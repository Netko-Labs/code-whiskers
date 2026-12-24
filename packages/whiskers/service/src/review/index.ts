import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import type { Review } from '@code-whiskers/whiskers-domain'
import { completeReview, createReview } from '../mutations'
import { getReviewRound, hasReviewOfHead } from '../queries'
import { createTokenTally } from '../shared/llm'
import { publishMergeBrief } from './brief-publish'
import { completeCheckRun } from './check-run'
import { passDocsOnly } from './docs-only'
import { fetchPrHead, type PrHead, type PrRef, postPrComment, startCheckRun } from './github'
import { fetchHeadInTime } from './head-in-time'
import { contractOfRound, learnFromFixed, resolveFixedThreads } from './loop'
import { runPipeline } from './pipeline'
import { reviewProvider } from './providers'
import { renderFailureComment } from './render'
import { isTransient, RETRY_DELAYS_MS, retryDelayFor } from './retry'
import type {
  PipelineAttempt,
  RepositorySettings,
  ReviewRequest,
  ReviewUsage,
  RunReviewOptions,
} from './types'
import { repositorySettings } from './watching'

export * from './agent-reply'
export type { MergeBrief } from './brief'
export * from './brief-publish'
export * from './check-run'
export * from './chunk'
export * from './conventions'
export * from './docs-only'
export * from './github'
export * from './grounding'
export * from './llm'
export * from './loop'
export * from './memory'
export * from './merge'
export * from './production'
export * from './prompt'
export * from './providers'
export * from './readiness'
export * from './render'
export * from './retry'
export * from './settle'
export * from './suppressions'
export * from './threads'
export type { CiState, HumanReason, LoopReadiness, ReviewRequest } from './types'
export * from './watching'

const logger = createLogger('whiskers-review')

// A failed review must be visible on the PR, but only once per head —
// webhook redeliveries and repeated failures must not pile up comments.
const failureNotified = new Set<string>()
const FAILURE_NOTIFIED_CAP = 1_000
// GitHub delivers opened/reopened/ready_for_review (and redeliveries) for one head; one review each.
const inFlight = new Set<string>()

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function headKeyOf(ref: PrRef, headSha: string): string {
  return `${ref.owner}/${ref.repo}#${ref.prNumber}@${headSha}`
}

/** Reviews the current head again and says what became of the request; the review runs on its own. */
export async function requestReview(ref: PrRef): Promise<ReviewRequest> {
  const settings = await repositorySettings(`${ref.owner}/${ref.repo}`)
  if (!settings.isWatched) {
    return { state: 'paused', message: 'Reviews are paused for this repository.' }
  }
  let head: PrHead
  try {
    head = await fetchHeadInTime(ref)
  } catch (error) {
    logger.warn({ ...ref, err: messageOf(error) }, 'review requested, but GitHub gave no head')
    const message = isTransient(error)
      ? 'GitHub is not answering right now. Try again in a minute.'
      : 'GitHub does not show this pull request. Check that CodeWhiskers still has access to it.'
    return { state: 'unreachable', message }
  }
  if (head.state !== 'open') return { state: 'closed', message: 'This pull request is closed.' }
  if (inFlight.has(headKeyOf(ref, head.sha))) {
    return { state: 'running', message: 'This push is already being reviewed.' }
  }
  void reviewOnce(ref, head, settings, { force: true }).catch((error: unknown) => {
    logger.error({ ...ref, err: messageOf(error) }, 'requested review crashed')
    reportError(error, { tags: { task: 'review', repo: `${ref.owner}/${ref.repo}` } })
  })
  return { state: 'started', message: `Reviewing ${head.sha.slice(0, 7)}.` }
}

/** The whole pipeline: diff -> chunks -> LLM -> settle against history -> PR review on GitHub. */
export async function runReview(
  ref: PrRef,
  options: RunReviewOptions = {},
): Promise<Review | undefined> {
  const settings = await repositorySettings(`${ref.owner}/${ref.repo}`)
  if (!settings.isWatched) {
    logger.info(ref, 'repository is paused in CodeWhiskers — review skipped')
    return undefined
  }
  return await reviewOnce(ref, await fetchPrHead(ref), settings, options)
}

/** Takes the head before anything is awaited, so two requests at the same moment start one review. */
async function reviewOnce(
  ref: PrRef,
  head: PrHead,
  settings: RepositorySettings,
  options: RunReviewOptions,
): Promise<Review | undefined> {
  const headKey = headKeyOf(ref, head.sha)
  if (inFlight.has(headKey)) {
    logger.info({ ...ref, headSha: head.sha }, 'this head is already being reviewed — skipped')
    return undefined
  }
  inFlight.add(headKey)
  try {
    const isReviewed = await hasReviewOfHead(ref.owner, ref.repo, ref.prNumber, head.sha)
    if (isReviewed && !options.force) {
      logger.info({ ...ref, headSha: head.sha }, 'this head was already reviewed — skipped')
      return undefined
    }
    if (!options.force) {
      const passed = await passDocsOnly(ref, head, settings).catch((error: unknown) => {
        logger.warn({ ...ref, err: messageOf(error) }, 'docs-only check failed — reviewing')
        return undefined
      })
      if (passed) return passed
    }
    return await reviewHead(ref, head, options)
  } finally {
    inFlight.delete(headKey)
  }
}

/** One review row per head; retries stay inside it so a transient failure never reads as one. */
async function reviewHead(
  ref: PrRef,
  head: PrHead,
  options: RunReviewOptions,
): Promise<Review | undefined> {
  const headSha = head.sha
  const review = await createReview({
    owner: ref.owner,
    repo: ref.repo,
    prNumber: ref.prNumber,
    headSha,
    headRef: head.branch,
    title: head.title,
    author: head.author,
    additions: head.additions,
    deletions: head.deletions,
    status: 'running',
    model: (await reviewProvider()).model,
    round: await getReviewRound(ref.owner, ref.repo, ref.prNumber),
  })
  if (!review) return undefined
  logger.info({ ...ref, headSha, reviewId: review.id }, 'review started')
  // The visible face in the PR's checks section — App auth only, null under PAT.
  const checkRunId = await startCheckRun(ref, headSha).catch((error: unknown) => {
    logger.warn(
      { ...ref, headSha, err: messageOf(error) },
      'no check on this push — a 403 means the GitHub App lacks Checks: read and write',
    )
    return null
  })
  const tokens = createTokenTally()
  const usage = (): ReviewUsage => ({
    model: review.model,
    inputTokens: tokens.input,
    outputTokens: tokens.output,
    reasoningTokens: tokens.reasoning,
  })

  const progress: PipelineAttempt = { isPosted: false }
  for (let attempt = 0; ; attempt += 1) {
    try {
      const { report, merged, deltaFrom, loop, memoryApplied } = await runPipeline(
        ref,
        head,
        review,
        tokens,
        progress,
        options,
      )
      const contract = contractOfRound(ref, headSha, loop)
      await completeCheckRun(ref, headSha, checkRunId, { report, contract }).catch((error) => {
        logger.warn({ err: messageOf(error) }, 'check run update failed')
      })
      await resolveFixedThreads(ref, headSha, loop.fixed)
      learnFromFixed(ref, headSha, loop.fixed)
      const completed = await completeReview(review.id, {
        status: 'completed',
        verdict: merged.verdict,
        loopVerdict: loop.verdict,
        fixedSinceLastRound: loop.fixedFingerprints,
        memoryApplied,
        summary: merged.summary,
        diffScope: deltaFrom ? 'delta' : 'full',
        deltaFrom,
        ...usage(),
      })
      // Off the retry path: a brief that cannot post never re-runs a completed review.
      if (loop.verdict === 'mergeable' || loop.verdict === 'needs_human') {
        void publishMergeBrief(ref).catch((error: unknown) => {
          logger.warn({ ...ref, err: messageOf(error) }, 'merge brief not posted')
        })
      }
      return completed
    } catch (error) {
      const delay = retryDelayFor(error, attempt)
      if (delay !== undefined) {
        logger.warn(
          { ...ref, headSha, attempt: attempt + 1, retryInMs: delay, err: messageOf(error) },
          'review attempt failed — retrying',
        )
        await sleep(delay)
        continue
      }
      reportError(error, { tags: { task: 'review', repo: `${ref.owner}/${ref.repo}` } })
      return await failReview(ref, headSha, review, checkRunId, messageOf(error), usage())
    }
  }
}

async function failReview(
  ref: PrRef,
  headSha: string,
  review: Review,
  checkRunId: number | null,
  message: string,
  usage: ReviewUsage,
): Promise<Review | undefined> {
  logger.error(
    { ...ref, headSha, err: message, attempts: RETRY_DELAYS_MS.length + 1 },
    'review failed',
  )
  await completeCheckRun(ref, headSha, checkRunId, { error: message }).catch(() => {})
  const failureKey = headKeyOf(ref, headSha)
  if (!failureNotified.has(failureKey)) {
    if (failureNotified.size >= FAILURE_NOTIFIED_CAP) failureNotified.clear()
    failureNotified.add(failureKey)
    await postPrComment(ref, renderFailureComment(headSha, message)).catch((error) => {
      logger.warn({ err: messageOf(error) }, 'failure comment delivery failed')
    })
  }
  return await completeReview(review.id, {
    status: 'failed',
    verdict: null,
    summary: message,
    ...usage,
  })
}
