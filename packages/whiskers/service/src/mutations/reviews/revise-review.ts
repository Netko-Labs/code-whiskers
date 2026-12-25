import { findingTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray } from 'drizzle-orm'
import { announce } from '../../realtime'
import type { ReviewRevision } from './types'

/**
 * Corrects what a completed review leaves open, findings and verdict in one go: whoever reads it
 * meanwhile sees either the old answer or the new one. `completedAt` stays, it is no new review.
 * Only here does a finding move from the open ones to those the review keeps as answered, and back.
 */
export const reviseReview = async (
  id: string,
  { answered, added, ...verdicts }: ReviewRevision,
): Promise<void> => {
  await db.transaction(async (tx) => {
    // First, and so a lock: two workers may put the same finding back at once during a deploy.
    const [review] = await tx
      .update(reviewTable)
      .set(verdicts)
      .where(eq(reviewTable.id, id))
      .returning({ answered: reviewTable.answered })
    if (!review) return
    const kept = new Map(
      [...review.answered, ...answered].map((finding) => [finding.fingerprint, finding]),
    )
    if (answered.length > 0) {
      const ids = answered.map((finding) => finding.id)
      await tx
        .delete(findingTable)
        .where(and(eq(findingTable.reviewId, id), inArray(findingTable.id, ids)))
    }
    const present = await tx
      .select({ fingerprint: findingTable.fingerprint })
      .from(findingTable)
      .where(eq(findingTable.reviewId, id))
    const open = new Set(present.map(({ fingerprint }) => fingerprint))
    const missing = added.filter(({ fingerprint }) => {
      if (!fingerprint) return true
      const isMissing = !open.has(fingerprint)
      open.add(fingerprint)
      return isMissing
    })
    if (missing.length > 0) {
      // As it stood, where the review kept it for the same conversation.
      const rows = missing.map((finding) => {
        const stored = kept.get(finding.fingerprint ?? '')
        return stored && stored.threadUrl === finding.threadUrl ? stored : finding
      })
      await tx.insert(findingTable).values(rows)
    }
    for (const fingerprint of open) kept.delete(fingerprint ?? '')
    await tx
      .update(reviewTable)
      .set({ answered: [...kept.values()] })
      .where(eq(reviewTable.id, id))
  })
  announce('reviews')
}
