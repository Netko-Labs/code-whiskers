import { REFUSED_KINDS, usageDayTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import type { Refusals } from './types'

/** Adds to what a day has: these leave no row behind that could be counted again. */
export const addRefusals = async (refusals: Refusals[], now = new Date()): Promise<void> => {
  if (refusals.length === 0) return
  await db
    .insert(usageDayTable)
    .values(
      refusals.map(({ day, projectId, signal, count }) => ({
        day,
        projectId,
        kind: REFUSED_KINDS[signal],
        count,
        updatedAt: now,
      })),
    )
    .onConflictDoUpdate({
      target: [usageDayTable.day, usageDayTable.kind, usageDayTable.projectId],
      set: { count: sql`${usageDayTable.count} + excluded.count`, updatedAt: now },
    })
}
