import { eventTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, desc, eq, sql } from 'drizzle-orm'
import { columnWithoutCredentials } from '../../shared/credentials'
import { MAX_ISSUE_TITLE } from '../../tracker'
import { decodeCursor, encodeCursor } from '../shared/cursor'
import { isUuid } from '../shared/ids'
import type { IssueEventPage } from './types'

/** One issue's events, newest first, keyset-paged on `(received_at, id)`. `null`: bad cursor. */
export const getIssueEvents = async (
  issueId: string,
  options: { cursor?: string; limit: number },
): Promise<IssueEventPage | null> => {
  if (!isUuid(issueId)) return { events: [], nextCursor: null, total: 0 }
  const cursor = options.cursor ? decodeCursor(options.cursor) : undefined
  if (cursor === null) return null
  if (cursor && (typeof cursor.value !== 'string' || Number.isNaN(Date.parse(cursor.value)))) {
    return null
  }

  const byIssue = eq(eventTable.issueId, issueId)
  const page = db
    .select({
      id: eventTable.id,
      eventId: eventTable.eventId,
      receivedAt: eventTable.receivedAt,
      level: eventTable.level,
      message: columnWithoutCredentials(sql`left(${eventTable.message}, ${MAX_ISSUE_TITLE})`),
      environment: eventTable.environment,
      release: eventTable.release,
    })
    .from(eventTable)
    .where(
      and(
        byIssue,
        cursor &&
          sql`(${eventTable.receivedAt}, ${eventTable.id}) < (${cursor.value}::timestamp, ${cursor.id}::uuid)`,
      ),
    )
    .orderBy(desc(eventTable.receivedAt), desc(eventTable.id))
    .limit(options.limit + 1)
  const [rows, [total]] = await Promise.all([
    page,
    db.select({ value: count() }).from(eventTable).where(byIssue),
  ])

  const events = rows.slice(0, options.limit)
  const last = events.at(-1)
  return {
    events,
    nextCursor:
      rows.length > options.limit && last
        ? encodeCursor(last.receivedAt.toISOString(), last.id)
        : null,
    total: total?.value ?? 0,
  }
}
