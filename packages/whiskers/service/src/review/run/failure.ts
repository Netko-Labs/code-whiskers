import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { clearFindings, completeReview, isLeftByPause, type ReviewUsage } from '../../mutations'
import {
  getDroppedReviews,
  getEarlierVerdict,
  getNewestAttempt,
  getPullRequestsSharing,
  hasFailedBefore,
  hasStandingVerdict,
} from '../../queries'
import { busyWith } from '../../shared/busy'
import { publishMergeBrief } from '../brief-publish'
import {
  completeCheckRun,
  completionOf,
  endOpenRuns,
  finishCheckRun,
  isCheckCurrent,
  postCompletedCheckRun,
} from '../check-run'
import { type PrRef, postPrComment } from '../github'
import { callOffAutoMerge, isCheckRequired } from '../merge'
import { heldNote, renderFailureComment } from '../render'
import type { CheckCompletion, CheckResult } from '../types'
import { LEFT_OPEN_AFTER_MS, LEFT_OPEN_LOOKBACK_MS } from './constants'
import { refOf } from './utils'

const logger = createLogger('whiskers-review')
/** Dropped pushes whose check is known to be done: since when, by the id of their review. */
const closed = new Map<string, number>()

/** What the check of a review that has no verdict says. */
const failed = (error: string): CheckResult => ({ error })
const stopped = (summary: string | null): CheckResult => ({ stopped: summary ?? '' })

/**
 * The word on a push that a pause left unread, where the branch waits for the check: it passes,
 * unless a verdict on the same commit holds it. Not for an agent, though: its auto-merge was to wait
 * for a review, also on another pull request with that commit.
 */
async function passingOf(review: Review): Promise<CheckCompletion> {
  const ref = refOf(review)
  const { headSha } = review
  const before = await getEarlierVerdict(review)
  if (before === 'held') {
    return completionOf(ref, headSha, stopped(`${review.summary}\n\n${heldNote()}`))
  }
  for (const pull of await getPullRequestsSharing(ref, headSha)) {
    if (!(await hasStandingVerdict(pull, headSha))) await callOffAutoMerge(pull)
  }
  return completionOf(ref, headSha, { isPaused: true, isCleared: before === 'cleared' })
}

/** What the check of a push says that nobody read. Throws while GitHub is silent about its branch. */
async function endingOf(review: Review): Promise<CheckCompletion> {
  const ref = refOf(review)
  if (isLeftByPause(review) && (await isCheckRequired(ref, review.headSha))) {
    return await passingOf(review)
  }
  return completionOf(ref, review.headSha, stopped(review.summary))
}

/**
 * What the check of a review without a verdict may say already. One that a pause ended keeps its
 * word, whatever its branch has come to require since.
 */
function wordsOn(review: Review): CheckResult[] {
  if (review.status === 'failed') return [failed(review.summary ?? '')]
  const word = stopped(review.summary)
  return isLeftByPause(review) ? [word, { isPaused: true }] : [word]
}

/**
 * Ends a review that broke. The pull request hears of it before the row is closed: a worker that
 * stops in between leaves a running row, which the sweep picks up, and not an open check nobody
 * would ever finish. One comment per push; the check can fail as often as it is asked.
 */
export async function failReview(
  review: Review,
  message: string,
  usage: ReviewUsage = {},
): Promise<void> {
  const ref = refOf(review)
  const { headSha } = review
  logger.error({ ...ref, headSha, reviewId: review.id, err: message }, 'review failed')
  await completeCheckRun(ref, review, failed(message)).catch((error: unknown) => {
    logger.warn({ ...ref, headSha, err: error }, 'failed review, but its check is open')
  })
  if (!(await hasFailedBefore(review))) {
    await postPrComment(ref, renderFailureComment(headSha, message)).catch((error: unknown) => {
      logger.warn({ ...ref, err: error }, 'failure comment delivery failed')
    })
  }
  const end = { status: 'failed', verdict: null, summary: message, ...usage } as const
  const told = await completeReview(review.id, end)
  // Only once the row is closed: a round without its findings would be told as a clean one.
  if (told) await clearFindings(review.id)
  await publishMergeBrief(refOf(told ?? review))
}

async function closing(review: Review, work: Promise<void>): Promise<void> {
  try {
    await work
    closed.set(review.id, Date.now())
  } catch (error) {
    const about = { ...refOf(review), headSha: review.headSha, err: error }
    logger.warn(about, 'the check of a dropped push is open')
  }
}

/** Throws when GitHub does not take it: whoever brought the news of this push asks again. */
export async function letThrough(review: Review): Promise<void> {
  await postCompletedCheckRun(refOf(review), review, await passingOf(review))
  closed.set(review.id, Date.now())
}

/**
 * Finishes the check of a push that was not reviewed, unless another review of it is coming. A
 * worker that stops waits for this: the next one does it only minutes later.
 */
export async function closeUnreviewed(review: Review): Promise<void> {
  const ref = refOf(review)
  const { headSha, summary } = review
  logger.info({ ...ref, headSha, reviewId: review.id, summary }, 'push not reviewed')
  await closing(review, busyWith(finishCheckRun(ref, review, () => endingOf(review))))
}

/**
 * Finishes the checks of pushes another worker dropped without telling GitHub: one that stops has
 * seconds, and pushes still reach it. Nothing else looks at a commit that is not the newest.
 */
export async function closeLeftOpen(now = Date.now()): Promise<void> {
  const from = now - LEFT_OPEN_LOOKBACK_MS
  for (const [id, since] of closed) if (since < from) closed.delete(id)
  const dropped = await getDroppedReviews(new Date(from), new Date(now - LEFT_OPEN_AFTER_MS))
  for (const review of dropped) {
    if (closed.has(review.id)) continue
    const end = async () => endOpenRuns(refOf(review), review, await endingOf(review))
    await closing(review, end())
  }
}

/**
 * Says once more how the newest review of a pull request ended without a verdict, unless its check
 * says so already. GitHub may have refused that from a worker that is gone, and nobody else knows
 * that the check is still open, or still the green one of the review before.
 */
export async function confirmEnding(ref: PrRef): Promise<void> {
  const { attempt, pull } = await getNewestAttempt(ref.owner, ref.repo, ref.prNumber)
  if (!attempt || pull?.state !== 'open' || pull.headSha !== attempt.headSha) return
  const { status, summary, headSha } = attempt
  if (status !== 'failed' && status !== 'superseded') return
  for (const word of wordsOn(attempt)) {
    if (await isCheckCurrent(ref, headSha, completionOf(ref, headSha, word))) return
  }
  const done =
    status === 'failed'
      ? completionOf(ref, headSha, failed(summary ?? ''))
      : await endingOf(attempt)
  await postCompletedCheckRun(ref, attempt, done)
}
