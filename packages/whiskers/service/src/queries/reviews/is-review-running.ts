import { ACTIVE_REVIEW_STATUSES, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, inArray } from 'drizzle-orm'
import { isReviewOf, type ReviewedPull } from '../../shared/review-state'

/**
 * Whether a review of this pull request, of any of its pushes, is waiting or under way. One whose
 * worker is gone counts too: another worker starts it again within minutes.
 */
export const isReviewRunning = async (pull: ReviewedPull): Promise<boolean> => {
  const active = await db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(and(isReviewOf(pull), inArray(reviewTable.status, ACTIVE_REVIEW_STATUSES)))
    .limit(1)
  return active.length > 0
}
