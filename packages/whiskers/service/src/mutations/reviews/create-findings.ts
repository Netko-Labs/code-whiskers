import {
  type Finding,
  type FindingInsert,
  findingTable,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { announce } from '../../realtime'
import { isReviewOf, type ReviewedPull } from '../../shared/review-state'

export const createFindings = async (data: FindingInsert[]): Promise<Finding[]> => {
  if (data.length === 0) return []
  return await db.insert(findingTable).values(data).returning()
}

/** A retried attempt writes its own findings; the failed one's must not linger beside them. */
export const clearFindings = async (reviewId: string): Promise<void> => {
  await db.delete(findingTable).where(eq(findingTable.reviewId, reviewId))
}

/** Thread URLs by finding id, once GitHub has the review's inline comments. */
export const linkFindingThreads = async (
  reviewId: string,
  urls: Map<string, string>,
): Promise<void> => {
  for (const [fingerprint, threadUrl] of urls) {
    await db
      .update(findingTable)
      .set({ threadUrl })
      .where(and(eq(findingTable.reviewId, reviewId), eq(findingTable.fingerprint, fingerprint)))
  }
}

/** Why a finding of the last round stands, as the check of an objection to it found. */
export const keepRuling = async (
  pull: ReviewedPull,
  fingerprint: string,
  reason: string,
): Promise<void> => {
  const last = db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(and(isReviewOf(pull), eq(reviewTable.status, 'completed')))
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  await db
    .update(findingTable)
    .set({ recheck: 'open', recheckReason: reason })
    .where(and(inArray(findingTable.reviewId, last), eq(findingTable.fingerprint, fingerprint)))
  announce('reviews')
}
