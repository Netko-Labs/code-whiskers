import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Review } from '@code-whiskers/whiskers-domain'
import { clearFindings, completeReview, type ReviewUsage } from '../../mutations'
import { getDroppedReviews, getNewestAttempt, hasFailedBefore } from '../../queries'
import { busyWith } from '../../shared/busy'
import { publishMergeBrief } from '../brief-publish'
import {
  completeCheckRun,
  completionOf,
  endOpenRuns,
  isCheckCurrent,
  postCompletedCheckRun,
} from '../check-run'
import { type PrRef, postPrComment } from '../github'
import { renderFailureComment } from '../render'
import type { CheckResult } from '../types'
import { LEFT_OPEN_AFTER_MS, LEFT_OPEN_LOOKBACK_MS } from './constants'
import { messageOf, refOf } from './utils'

const logger = createLogger('whiskers-review')
/** Dropped pushes whose check is known to be done: since when, by the id of their review. */
const closed = new Map<string, number>()

/** What the check of a review that has no verdict says. */
const failed = (id: string, error: string): CheckResult => ({
  error,
  detailsUrl: new URL(`/console/reviews/${id}`, whiskersEnvConfig.app.webBaseUrl).toString(),
})
const stopped = (summary: string | null): CheckResult => ({ stopped: summary ?? '' })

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
  await completeCheckRun(ref, review, failed(review.id, message)).catch((error: unknown) => {
    logger.warn({ ...ref, headSha, err: messageOf(error) }, 'failed review, but its check is open')
  })
  if (!(await hasFailedBefore(review))) {
    await postPrComment(ref, renderFailureComment(headSha, message)).catch((error: unknown) => {
      logger.warn({ ...ref, err: messageOf(error) }, 'failure comment delivery failed')
    })
  }
  const end = { status: 'failed', verdict: null, summary: message, ...usage } as const
  // Only once the row is closed: a round without its findings would be told as a clean one.
  if (await completeReview(review.id, end)) await clearFindings(review.id)
  await publishMergeBrief(ref)
}

async function closing(review: Review, work: Promise<void>): Promise<void> {
  try {
    await work
    closed.set(review.id, Date.now())
  } catch (error) {
    const about = { ...refOf(review), headSha: review.headSha, err: messageOf(error) }
    logger.warn(about, 'the check of a dropped push is open')
  }
}

/**
 * Finishes the check of a push that was not reviewed, unless another review of it is coming. A
 * worker that stops waits for this: the next one does it only minutes later.
 */
export async function closeUnreviewed(review: Review): Promise<void> {
  const ref = refOf(review)
  const { headSha, summary } = review
  logger.info({ ...ref, headSha, reviewId: review.id, summary }, 'push not reviewed')
  await closing(review, busyWith(completeCheckRun(ref, review, stopped(summary))))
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
    const ref = refOf(review)
    const done = completionOf(ref, review.headSha, stopped(review.summary))
    await closing(review, endOpenRuns(ref, review, done))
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
  const { id, status, summary, headSha } = attempt
  if (status !== 'failed' && status !== 'superseded') return
  const ending = status === 'failed' ? failed(id, summary ?? '') : stopped(summary)
  const done = completionOf(ref, headSha, ending)
  if (!(await isCheckCurrent(ref, headSha, done))) await postCompletedCheckRun(ref, attempt, done)
}
