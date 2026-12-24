import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import {
  clearFindings,
  completeReview,
  describeReview,
  supersedePausedReview,
} from '../../mutations'
import { getReviewRound, isOvertaken, isWholeReadOwed } from '../../queries'
import { publishMergeBrief } from '../brief-publish'
import { beginCheckRun, completeCheckRun } from '../check-run'
import { unreadPaths } from '../coverage'
import { passDocsOnly } from '../docs-only'
import { contractOfRound, learnFromFixed, resolveFixedThreads } from '../loop'
import { runPipeline } from '../pipeline'
import { type ReviewProvider, ReviewProviderError, reviewProvider } from '../providers'
import { retryDelayFor } from '../retry'
import { readFromStudio } from '../studio-client'
import type { PipelineAttempt, PipelineResult } from '../types'
import { repositorySettings } from '../watching'
import { checkpoint, lookAgain, ReviewStopped, stopIfOutdated, waitForRetry } from './checkpoint'
import { closeUnreviewed, failReview } from './failure'
import type { Flight, PreparedReview } from './types'
import { headOf, messageOf, usageOf } from './utils'

const logger = createLogger('whiskers-review')

/**
 * The worker's env stands in for a studio that does not answer. Without a key there, the key is
 * most likely studio's: worth another attempt, where asking the provider would fail for good. A 404
 * is no answer either: the proxy in front gives it while studio's container is gone.
 */
async function assertKeyIsKnown(reviewer: ReviewProvider): Promise<void> {
  const { credentials } = await reviewer.status()
  if (credentials.some(({ isSet }) => isSet)) return
  const { isKnown } = await readFromStudio<unknown>('reviewer', {}, null)
  if (isKnown) return
  throw new ReviewProviderError(
    'the AI reviewer has no key: the worker has none, and the console did not answer',
    { kind: 'transient' },
  )
}

/** What must be known before a model is paid, and what the console shows of a review that runs. */
async function prepare(flight: Flight): Promise<PreparedReview> {
  const { github } = await lookAgain(flight)
  const { owner, repo, prNumber } = flight.ref
  const settings = await repositorySettings(`${owner}/${repo}`)
  if (!settings.isWatched) {
    const closed = await supersedePausedReview(flight.review.id, usageOf(flight.tokens))
    // It may have been the second review of its commit, and then the first verdict ends here too.
    if (closed) await publishMergeBrief(flight.ref)
    throw new ReviewStopped(closed)
  }
  const head = headOf(github)
  const reviewer = await reviewProvider()
  flight.review = await describeReview(flight.review.id, {
    headRef: head.branch,
    title: head.title,
    author: head.author,
    additions: head.additions,
    deletions: head.deletions,
    round: await getReviewRound(owner, repo, prNumber, flight.review.createdAt),
    model: reviewer.model,
  })
  await assertKeyIsKnown(reviewer)
  return { head, settings, isWholeDiff: await isWholeReadOwed(flight.review) }
}

async function passedAsDocs(
  { ref, review }: Flight,
  { head, settings, isWholeDiff }: PreparedReview,
): Promise<boolean> {
  if (isWholeDiff) return false
  return await passDocsOnly(ref, head, settings, review).catch((error: unknown) => {
    logger.warn({ ...ref, err: messageOf(error) }, 'docs-only check failed — reviewing')
    return false
  })
}

/** Publishes a verdict: the check, the threads it settles, the row, and the brief. */
async function conclude({ ref, review, tokens }: Flight, result: PipelineResult): Promise<void> {
  const { report, merged, deltaFrom, loop, memoryApplied, memorySkipped } = result
  const { headSha } = review
  const contract = contractOfRound(ref, headSha, loop)
  await completeCheckRun(ref, review, { report, contract }).catch((error: unknown) => {
    logger.warn({ ...ref, headSha, err: messageOf(error) }, 'check run update failed')
  })
  await resolveFixedThreads(ref, headSha, loop.fixed)
  learnFromFixed(ref, headSha, loop.fixed)
  await completeReview(review.id, {
    status: 'completed',
    verdict: merged.verdict,
    loopVerdict: loop.verdict,
    round: loop.round,
    fixedSinceLastRound: loop.fixedFingerprints,
    unreadFiles: unreadPaths(report.coverage),
    memoryApplied,
    memorySkipped,
    summary: merged.summary,
    diffScope: deltaFrom ? 'delta' : 'full',
    deltaFrom,
    ...usageOf(tokens),
  })
  // With a new base branch the same commit is read again, and this verdict is not the last word.
  if (await isOvertaken(review)) return
  // Never throws. Waited for, so that a worker that is told to stop lets it out too.
  await publishMergeBrief(ref)
}

/**
 * Attempts until there is a verdict or no point in another try. They share one row and one check,
 * so a transient failure never reads as one, and a verdict already paid for is only published again.
 */
async function reviewUntilDone(flight: Flight): Promise<void> {
  const progress: PipelineAttempt = {
    isPosted: false,
    checkpoint: (next) => checkpoint(flight, next),
  }
  let result: PipelineResult | undefined
  let delayMs = 0
  for (let attempt = 0; ; attempt += 1) {
    try {
      if (delayMs > 0) await waitForRetry(flight, delayMs)
      if (!result) {
        const prepared = await prepare(flight)
        if (await passedAsDocs(flight, prepared)) return
        const { ref, review, tokens } = flight
        const options = { force: prepared.isWholeDiff }
        result = await runPipeline(ref, prepared.head, review, tokens, progress, options)
      }
      return await conclude(flight, result)
    } catch (error) {
      if (error instanceof ReviewStopped) throw error
      const next = retryDelayFor(error, attempt)
      const { ref, review, tokens } = flight
      if (next === undefined) {
        reportError(error, { tags: { task: 'review', repo: `${ref.owner}/${ref.repo}` } })
        // Nobody needs to hear that the review of a replaced push broke.
        await stopIfOutdated(flight)
        return await failReview(review, messageOf(error), usageOf(tokens))
      }
      delayMs = next
      logger.warn(
        { ...ref, headSha: review.headSha, attempt: attempt + 1, delayMs, err: messageOf(error) },
        'review attempt failed — retrying',
      )
    }
  }
}

/** One claimed review from start to end. What it throws leaves a running row for the sweep. */
export async function reviewPush(flight: Flight): Promise<void> {
  const { ref, review } = flight
  logger.info({ ...ref, headSha: review.headSha, reviewId: review.id }, 'review started')
  beginCheckRun(ref, review.headSha)
  try {
    await reviewUntilDone(flight)
  } catch (error) {
    if (!(error instanceof ReviewStopped)) throw error
    logger.info({ ...flight.ref, headSha: review.headSha, why: error.message }, 'review stopped')
    if (!error.closed) return
    // An attempt may have stored what it found before the review lost its point.
    await clearFindings(error.closed.id)
    await closeUnreviewed(error.closed)
  }
}
