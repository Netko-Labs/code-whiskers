import { type FindingInsert, findingTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq } from 'drizzle-orm'
import type { ReviewUsage, StoredRound } from './types'

const isRunning = (id: string) => and(eq(reviewTable.id, id), eq(reviewTable.status, 'running'))

/**
 * Keeps what a running review came to, all or nothing, before anybody hears of it: whoever takes it
 * over tells that instead of paying for it again. A running row with a `loopVerdict` holds a round.
 */
export const storeRound = async (
  id: string,
  round: StoredRound & ReviewUsage,
  findings: FindingInsert[],
): Promise<void> => {
  await db.transaction(async (tx) => {
    const kept = await tx
      .update(reviewTable)
      .set(round)
      .where(isRunning(id))
      .returning({ id: reviewTable.id })
    if (kept.length === 0) return
    await tx.delete(findingTable).where(eq(findingTable.reviewId, id))
    if (findings.length > 0) await tx.insert(findingTable).values(findings)
  })
}

/** Only one worker is given a stored round: a push that stops that one as well is read again. */
export const takeStoredRound = async (id: string): Promise<void> => {
  await db.update(reviewTable).set({ loopVerdict: null }).where(isRunning(id))
}
