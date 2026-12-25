import { session } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { inArray } from 'drizzle-orm'

/**
 * Which of these sessions nobody has ended. One that ran out is stored until it is asked for, but has
 * no socket left: each closes by a timer of its own when its session runs out.
 */
export const getStoredSessions = async (ids: string[]): Promise<Set<string>> => {
  const rows = await db.select({ id: session.id }).from(session).where(inArray(session.id, ids))
  return new Set(rows.map(({ id }) => id))
}
