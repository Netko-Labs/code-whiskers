import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Review } from '@code-whiskers/whiskers-domain'
import { completeReview, type ReviewUsage } from '../../mutations'
import { hasFailedBefore } from '../../queries'
import { completeCheckRun } from '../check-run'
import { postPrComment } from '../github'
import { renderFailureComment } from '../render'
import { messageOf, refOf } from './utils'

const logger = createLogger('whiskers-review')
let closing = 0

/** Whether GitHub is still being told of pushes that were not reviewed. */
export const isClosingChecks = (): boolean => closing > 0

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
  const detailsUrl = new URL(
    `/console/reviews/${review.id}`,
    whiskersEnvConfig.app.webBaseUrl,
  ).toString()
  await completeCheckRun(ref, review, { error: message, detailsUrl }).catch((error: unknown) => {
    logger.warn({ ...ref, headSha, err: messageOf(error) }, 'failed review, but its check is open')
  })
  if (!(await hasFailedBefore(review))) {
    await postPrComment(ref, renderFailureComment(headSha, message)).catch((error: unknown) => {
      logger.warn({ ...ref, err: messageOf(error) }, 'failure comment delivery failed')
    })
  }
  await completeReview(review.id, { status: 'failed', verdict: null, summary: message, ...usage })
}

/** Finishes the check of a push that was not reviewed, unless another review of it is coming. */
export async function closeUnreviewed(review: Review): Promise<void> {
  const ref = refOf(review)
  const { headSha, summary } = review
  logger.info({ ...ref, headSha, reviewId: review.id, summary }, 'push not reviewed')
  closing += 1
  await completeCheckRun(ref, review, { stopped: summary ?? '' }).catch((error: unknown) => {
    logger.warn({ ...ref, headSha, err: messageOf(error) }, 'the check of a dropped push is open')
  })
  closing -= 1
}
