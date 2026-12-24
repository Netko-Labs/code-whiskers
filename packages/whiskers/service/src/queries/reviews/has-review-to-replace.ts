import { ACTIVE_REVIEW_STATUSES, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, inArray } from 'drizzle-orm'
import { isReviewOf, type ReviewedPull } from '../../shared/review-state'

/** Whether the pull request has a verdict, of any of its pushes, or a review that will give one. */
export const hasReviewToReplace = async (pull: ReviewedPull): Promise<boolean> => {
  const [review] = await db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(
      and(isReviewOf(pull), inArray(reviewTable.status, [...ACTIVE_REVIEW_STATUSES, 'completed'])),
    )
    .limit(1)
  return review !== undefined
}
