import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import {
  clearFindings,
  completeReview,
  describeReview,
  storeRound,
  supersedePausedReview,
} from '../../mutations'
import { getReviewRound, isOvertaken, isReadingAsked, isWholeReadOwed } from '../../queries'
import { readFromStudio } from '../../shared/studio'
import { publishMergeBrief } from '../brief-publish'
import { beginCheckRun, completeCheckRun } from '../check-run'
import { type DocsOnlyOutcome, passDocsOnly } from '../docs-only'
import { contractOfRound, findingRows, learnFromFixed } from '../loop'
import {
  type PipelineAttempt,
  type PipelineResult,
  postRound,
  runPipeline,
  storedRound,
} from '../pipeline'
import { type ReviewProvider, ReviewProviderError, reviewProvider } from '../providers'
import { tellRulings } from '../recheck'
import { RETRY_DELAYS_MS, retryDelayFor, TELL_DELAYS_MS } from '../retry'
import { repositorySettings } from '../watching'
import { checkpoint, lookAgain, ReviewStopped, stopIfOutdated, waitForRetry } from './checkpoint'
import { REBASE_PATIENCE_MS } from './constants'
import { closeUnreviewed, failReview } from './failure'
import type { Flight, PreparedReview } from './types'
import { headOf, isWeighed, reasonOf, refOf, roundOf, usageOf } from './utils'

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
  const { github, pull } = await lookAgain(flight)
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
    baseRef: pull.baseRef,
    title: head.title,
    author: head.author,
    additions: head.additions,
    deletions: head.deletions,
    round: await getReviewRound(owner, repo, prNumber, flight.review.createdAt),
    model: reviewer.model,
  })
  await assertKeyIsKnown(reviewer)
  const isWholeDiff = await isWholeReadOwed(flight.review)
  const isAsked = isWholeDiff && (await isReadingAsked(flight.review))
  return { head, settings, isWholeDiff, isAsked }
}

async function tryDocsOnly(
  { ref, review }: Flight,
  { head, settings, isWholeDiff }: PreparedReview,
): Promise<DocsOnlyOutcome> {
  if (isWholeDiff) return 'reviewable'
  return await passDocsOnly(ref, head, settings, review).catch((error: unknown) => {
    logger.warn({ ...ref, err: error }, 'docs-only check failed — reviewing')
    return 'reviewable' as const
  })
}

/**
 * The round to tell: read and paid for now, or what a worker that is gone had stored of it. None when
 * the push changed only docs and that settled it.
 */
async function weigh(
  flight: Flight,
  progress: PipelineAttempt,
): Promise<PipelineResult | undefined> {
  if (isWeighed(flight.review)) return await storedRound(flight.ref, flight.review)
  const prepared = await prepare(flight)
  const docs = await tryDocsOnly(flight, prepared)
  if (docs === 'passed') return undefined
  return await runPipeline(flight.ref, prepared.head, flight.review, flight.tokens, progress, {
    force: prepared.isWholeDiff,
    isAsked: prepared.isAsked,
    isDocsOnly: docs === 'blocked',
  })
}

async function store({ review, tokens }: Flight, result: PipelineResult): Promise<void> {
  const findings = findingRows(review.id, result.loop.findings)
  await storeRound(review.id, { ...roundOf(result), ...usageOf(tokens) }, findings)
}

/** Publishes a verdict: the review, the check, the threads it settles, the row, and the brief. */
async function conclude(
  { ref, review, tokens }: Flight,
  result: PipelineResult,
  progress: PipelineAttempt,
): Promise<void> {
  const loop = await postRound(ref, review, result, progress)
  const { report, merged, deltaFrom } = result
  const { headSha } = review
  const contract = contractOfRound(ref, headSha, loop, report.coverage)
  await completeCheckRun(ref, review, { report, contract }).catch((error: unknown) => {
    logger.warn({ ...ref, headSha, err: error }, 'check run update failed')
  })
  if (!progress.isAnswered) {
    progress.isAnswered = true
    await tellRulings(ref, { headSha, round: loop.round }, loop.ruled)
    const fixed = loop.ruled.filter(({ ruling }) => ruling.outcome === 'fixed')
    learnFromFixed(
      ref,
      headSha,
      fixed.map(({ thread }) => thread),
    )
  }
  const told = await completeReview(review.id, {
    ...roundOf(result),
    status: 'completed',
    verdict: merged.verdict,
    diffScope: deltaFrom ? 'delta' : 'full',
    ...usageOf(tokens),
  })
  // With a new base branch the same commit is read again, and this verdict is not the last word.
  if (await isOvertaken(review)) return
  // Never throws. Waited for, so that a worker that is told to stop lets it out too. The rounds are
  // found by the name the repository has now, which may be another one than when this began.
  await publishMergeBrief(refOf(told ?? review))
}

/**
 * Attempts until there is a verdict or no point in another try. They share one row and one check,
 * so a transient failure never reads as one. A verdict already paid for is only published again, with
 * attempts of its own: a model that stalled before must not cost it.
 */
async function reviewUntilDone(flight: Flight): Promise<void> {
  const isTakenOver = isWeighed(flight.review)
  let isRebaseAwaited = false
  const progress: PipelineAttempt = {
    isStored: isTakenOver,
    postedAs: isTakenOver ? undefined : null,
    isAnswered: false,
    checkpoint: (next) => checkpoint(flight, next),
    waitForRebase: async () => {
      if (isRebaseAwaited) return
      isRebaseAwaited = true
      await waitForRetry(flight, REBASE_PATIENCE_MS)
    },
  }
  let result: PipelineResult | undefined
  let delayMs = 0
  for (let attempt = 0; ; attempt += 1) {
    try {
      if (delayMs > 0) await waitForRetry(flight, delayMs)
      result ??= await weigh(flight, progress)
      if (!result) return
      if (!progress.isStored) {
        await store(flight, result)
        progress.isStored = true
        attempt = 0
      }
      return await conclude(flight, result, progress)
    } catch (error) {
      if (error instanceof ReviewStopped) throw error
      const delays = progress.isStored ? TELL_DELAYS_MS : RETRY_DELAYS_MS
      const next = retryDelayFor(error, attempt, Date.now(), delays)
      const { ref, review, tokens } = flight
      const about = { ...ref, headSha: review.headSha, attempt: attempt + 1, err: error }
      if (next === undefined) {
        logger.error(about, 'review attempt failed — giving up')
        reportError(error, { tags: { task: 'review', repo: `${ref.owner}/${ref.repo}` } })
        // Nobody needs to hear that the review of a replaced push broke.
        await stopIfOutdated(flight)
        return await failReview(review, reasonOf(error), usageOf(tokens))
      }
      delayMs = next
      logger.warn({ ...about, delayMs }, 'review attempt failed — retrying')
    }
  }
}

/** One claimed review from start to end. What it throws leaves a running row for the sweep. */
export async function reviewPush(flight: Flight): Promise<void> {
  const { ref, review } = flight
  const { id: reviewId, headSha } = review
  flight.isPosting = isWeighed(review)
  logger.info({ ...ref, headSha, reviewId, isWeighed: flight.isPosting }, 'review started')
  // The worker that weighed it left its check open.
  if (!flight.isPosting) beginCheckRun(ref, review)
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
