import {
  ACTIVE_REVIEW_STATUSES,
  pullRequestTable,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, gt, inArray, ne, or, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { isPullRequestOfReview, isReviewOf, isSameBase } from '../../shared/review-state'

const hasSibling = async (review: Review, condition: SQL | undefined): Promise<boolean> => {
  const siblings = await db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(
      and(
        isReviewOf(review),
        eq(reviewTable.headSha, review.headSha),
        ne(reviewTable.id, review.id),
        condition,
      ),
    )
    .limit(1)
  return siblings.length > 0
}

/** Whether another review of the same push failed, so its pull request was already told. */
export const hasFailedBefore = (review: Review): Promise<boolean> =>
  hasSibling(review, eq(reviewTable.status, 'failed'))

/**
 * Whether another review of the same push is under way, or has ended after this one did. The last
 * one to end finishes the check and speaks for the commit; what GitHub takes from this one late
 * must not undo that.
 */
export const isOvertaken = (review: Review): Promise<boolean> => {
  const own = alias(reviewTable, 'own')
  const end = db.select({ at: own.completedAt }).from(own).where(eq(own.id, review.id))
  return hasSibling(
    review,
    or(inArray(reviewTable.status, ACTIVE_REVIEW_STATUSES), gt(reviewTable.completedAt, end)),
  )
}

/**
 * What the last verdict before a review that never took place did to its commit. One about another
 * base branch is about another diff.
 */
export const getEarlierVerdict = async (review: Review): Promise<'cleared' | 'held' | null> => {
  const [last] = await db
    .select({
      verdict: reviewTable.verdict,
      baseRef: reviewTable.baseRef,
      baseNow: pullRequestTable.baseRef,
    })
    .from(reviewTable)
    .leftJoin(pullRequestTable, isPullRequestOfReview)
    .where(
      and(
        isReviewOf(review),
        eq(reviewTable.headSha, review.headSha),
        eq(reviewTable.status, 'completed'),
      ),
    )
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  if (!last || !isSameBase(last.baseRef, last.baseNow)) return null
  return last.verdict === 'approve' ? 'cleared' : 'held'
}
