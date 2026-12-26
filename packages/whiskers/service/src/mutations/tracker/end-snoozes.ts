import { issueTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, lte, ne } from 'drizzle-orm'
import { announce } from '../../realtime'
import { DELETED_FINGERPRINT, REOPENED } from './constants'

/**
 * An issue put off until a time is back once that is over, whether it happened again or not: whoever
 * snoozed it waits for it. Every other archive ends with an event, so ingest ends those.
 */
export async function endSnoozes(now = new Date()): Promise<void> {
  const ended = await db
    .update(issueTable)
    .set({ ...REOPENED, unarchivedAt: now })
    .where(
      and(
        eq(issueTable.status, 'archived'),
        lte(issueTable.archivedUntil, now),
        ne(issueTable.fingerprint, DELETED_FINGERPRINT),
      ),
    )
    .returning({ id: issueTable.id })
  if (ended.length > 0) announce('issues')
}
