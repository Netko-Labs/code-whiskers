import { ACTIVE_REVIEW_STATUSES, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, inArray } from 'drizzle-orm'
import { isReviewOf, type ReviewedPull } from '../../shared/review-state'

/** Whether the pull request has a verdict, of any of its pushes, or a review that will give one. */
export const hasReviewToReplace = async (
  pull: ReviewedPull,
  reader: Pick<typeof db, 'select'> = db,
): Promise<boolean> => {
  const [review] = await reader
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(
      and(isReviewOf(pull), inArray(reviewTable.status, [...ACTIVE_REVIEW_STATUSES, 'completed'])),
    )
    .limit(1)
  return review !== undefined
}
