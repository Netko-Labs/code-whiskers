import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, isNull, lte, or } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { isReviewOf } from '../../shared/review-state'

/** A worker from before it was kept did not say whether it was somebody who had the whole diff read. */
const isAskedFor = or(
  reviewTable.isAsked,
  and(isNull(reviewTable.isAsked), eq(reviewTable.diffScope, 'full')),
)

/**
 * Whether somebody asked for a reading, of this commit or one before it, and has had none since. They
 * get one, also of a change that was read before.
 */
export const isReadingAsked = async (review: Review): Promise<boolean> => {
  const own = alias(reviewTable, 'own')
  const start = db.select({ at: own.createdAt }).from(own).where(eq(own.id, review.id))
  const [last] = await db
    .select({ status: reviewTable.status })
    .from(reviewTable)
    .where(
      and(
        isReviewOf(review),
        or(eq(reviewTable.status, 'completed'), isAskedFor),
        lte(reviewTable.createdAt, start),
      ),
    )
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  return last !== undefined && last.status !== 'completed'
}
