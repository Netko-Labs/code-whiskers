import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Review } from '@code-whiskers/whiskers-domain'
import { completeReview, type ReviewUsage } from '../../mutations'
import { getNewestAttempt, hasFailedBefore } from '../../queries'
import { busyWith } from '../../shared/busy'
import { publishMergeBrief } from '../brief-publish'
import { completeCheckRun, completionOf, postCompletedCheckRun } from '../check-run'
import { isCheckCurrent, type PrRef, postPrComment } from '../github'
import { renderFailureComment } from '../render'
import type { CheckResult } from '../types'
import { messageOf, refOf } from './utils'

const logger = createLogger('whiskers-review')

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
  await completeReview(review.id, { status: 'failed', verdict: null, summary: message, ...usage })
  await publishMergeBrief(ref)
}

/**
 * Finishes the check of a push that was not reviewed, unless another review of it is coming. A
 * worker that stops waits for this: the next one only looks at the newest commit.
 */
export async function closeUnreviewed(review: Review): Promise<void> {
  const ref = refOf(review)
  const { headSha, summary } = review
  logger.info({ ...ref, headSha, reviewId: review.id, summary }, 'push not reviewed')
  await busyWith(completeCheckRun(ref, review, stopped(summary))).catch((error: unknown) => {
    logger.warn({ ...ref, headSha, err: messageOf(error) }, 'the check of a dropped push is open')
  })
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
