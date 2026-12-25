import {
  type FindingInsert,
  findingTable,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray } from 'drizzle-orm'
import { announce } from '../../realtime'

export type ReviewRevision = Partial<
  Pick<Review, 'verdict' | 'loopVerdict' | 'fixedSinceLastRound' | 'withdrawnSinceLastRound'>
> & {
  removed: string[]
  added: FindingInsert[]
}

/**
 * Corrects what a completed review leaves open, findings and verdict in one go: whoever reads it
 * meanwhile sees either the old answer or the new one. `completedAt` stays, it is no new review.
 */
export const reviseReview = async (
  id: string,
  { removed, added, ...verdicts }: ReviewRevision,
): Promise<void> => {
  await db.transaction(async (tx) => {
    // First, and so a lock: two workers may put the same finding back at once during a deploy.
    await tx.update(reviewTable).set(verdicts).where(eq(reviewTable.id, id))
    if (removed.length > 0) {
      await tx
        .delete(findingTable)
        .where(and(eq(findingTable.reviewId, id), inArray(findingTable.id, removed)))
    }
    if (added.length > 0) {
      const present = await tx
        .select({ fingerprint: findingTable.fingerprint })
        .from(findingTable)
        .where(eq(findingTable.reviewId, id))
      const known = new Set(present.map(({ fingerprint }) => fingerprint))
      const missing = added.filter(({ fingerprint }) => {
        if (!fingerprint) return true
        const isMissing = !known.has(fingerprint)
        known.add(fingerprint)
        return isMissing
      })
      if (missing.length > 0) await tx.insert(findingTable).values(missing)
    }
  })
  announce('reviews')
}
