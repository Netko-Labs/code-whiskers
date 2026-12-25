import { findingTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { desc, eq } from 'drizzle-orm'
import type { ReviewWithFindings } from './types'
import { isCompletedBefore } from './utils'

/**
 * The last completed review of this PR before `before`. A re-review needs to
 * know what it already said, or it reports the same finding on every push.
 */
export const getPreviousReview = async (
  owner: string,
  repo: string,
  prNumber: number,
  before: Date,
): Promise<ReviewWithFindings | undefined> => {
  const review = await db
    .select()
    .from(reviewTable)
    .where(isCompletedBefore({ owner, repo, prNumber }, before))
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
    .then(([r]) => r)
  if (!review) return undefined

  const findings = await db.select().from(findingTable).where(eq(findingTable.reviewId, review.id))
  return { review, findings }
}

/** How often this PR was reviewed to the end, for the "reviewed 3x before" line. */
export const countReviews = async (
  owner: string,
  repo: string,
  prNumber: number,
  before: Date,
): Promise<number> => {
  const rows = await db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(isCompletedBefore({ owner, repo, prNumber }, before))
  return rows.length
}
