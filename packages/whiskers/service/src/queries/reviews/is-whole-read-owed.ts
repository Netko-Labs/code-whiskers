import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, lte } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { isReviewOf, isSameBase, isWordOnEveryCommit } from '../../shared/review-state'

/**
 * Whether a review that starts is to read the whole diff: it was asked to, or one before it was and
 * none has finished since. A verdict about another base branch is no base to read only the changes
 * from.
 */
export const isWholeReadOwed = async (review: Review): Promise<boolean> => {
  const own = alias(reviewTable, 'own')
  const start = db.select({ at: own.createdAt }).from(own).where(eq(own.id, review.id))
  const [last] = await db
    .select({ status: reviewTable.status, baseRef: reviewTable.baseRef })
    .from(reviewTable)
    .where(and(isReviewOf(review), isWordOnEveryCommit, lte(reviewTable.createdAt, start)))
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  if (!last) return false
  return last.status !== 'completed' || !isSameBase(last.baseRef, review.baseRef)
}
