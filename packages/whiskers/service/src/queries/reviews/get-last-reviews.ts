import { REVIEW_STATUSES, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { desc, inArray } from 'drizzle-orm'
import { listReviews } from './list-reviews'
import type { ReviewedRepository } from './types'

/** Every repository that was ever reviewed, with its newest review in one of these statuses. */
export const getLastReviews = async (statuses: string[]): Promise<ReviewedRepository[]> => {
  const known = REVIEW_STATUSES.filter((status) => statuses.includes(status))
  const newest = await db
    .selectDistinctOn([reviewTable.owner, reviewTable.repo], { id: reviewTable.id })
    .from(reviewTable)
    .where(inArray(reviewTable.status, known))
    .orderBy(reviewTable.owner, reviewTable.repo, desc(reviewTable.createdAt))
  const ids = newest.map(({ id }) => id)
  const reviews = await listReviews(inArray(reviewTable.id, ids), ids.length)
  return reviews.map((review) => ({ owner: review.owner, repo: review.repo, lastReview: review }))
}
