import { logLineTable, spanTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, between, eq, sql } from 'drizzle-orm'
import { withoutCredentials } from '../../shared/credentials'
import { TRACE_LOG_LIMIT, TRACE_LOG_WINDOW_MS } from './constants'
import type { EventTrace } from './types'

const NOTHING: EventTrace = { logs: [], totalLogs: 0, hasSpans: false }

const linesAround = (traceId: string, at: Date) =>
  db
    .select({
      timestamp: logLineTable.timestamp,
      level: logLineTable.level,
      service: logLineTable.service,
      message: logLineTable.message,
      total: sql<number>`(count(*) over ())::int`,
    })
    .from(logLineTable)
    .where(
      and(
        eq(logLineTable.traceId, traceId),
        between(
          logLineTable.timestamp,
          new Date(at.getTime() - TRACE_LOG_WINDOW_MS),
          new Date(at.getTime() + TRACE_LOG_WINDOW_MS),
        ),
      ),
    )
    .orderBy(
      sql`abs(extract(epoch from (${logLineTable.timestamp} - ${at.toISOString()}::timestamp)))`,
    )
    .limit(TRACE_LOG_LIMIT)

/** SDKs put a trace id on nearly every event; only some of those traces sent us anything. */
export async function eventTraceOf(traceId: string | null, at: Date): Promise<EventTrace> {
  if (!traceId) return NOTHING
  const [lines, spans] = await Promise.all([
    linesAround(traceId, at),
    db.select({ id: spanTable.id }).from(spanTable).where(eq(spanTable.traceId, traceId)).limit(1),
  ])
  return {
    logs: lines
      .map(({ total: _, ...line }) => ({ ...line, message: withoutCredentials(line.message) }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()),
    totalLogs: lines.at(0)?.total ?? 0,
    hasSpans: spans.length > 0,
  }
}
