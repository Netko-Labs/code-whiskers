import { logLineTable, spanTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc, eq, getTableColumns, inArray, sql } from 'drizzle-orm'
import { withoutCredentials } from '../../shared/credentials'
import { unwrappedJsonb } from '../../shared/jsonb'
import { asDate, inProjects, type Row } from '../shared/sql'
import {
  MAX_TRACE_FAILURES,
  MAX_TRACE_SPANS,
  TRACE_CONTEXT_ERRORS,
  TRACE_SLACK_MS,
} from './constants'
import { readableSpan } from './readable'
import type { TraceContext, TraceSpan } from './types'
import { spellingsOf } from './utils'

const ORDER = [asc(spanTable.startTime), asc(spanTable.id)]

// Counted here because a Date loses the microseconds that order the spans of a short trace.
const OFFSET_MS = sql<number>`(extract(epoch from ${spanTable.startTime} - min(${spanTable.startTime}) over ()) * 1000)::double precision`

export const getTrace = async (traceId: string): Promise<TraceSpan[]> => {
  const isOfIt = inArray(spanTable.traceId, spellingsOf(traceId))
  const first = db
    .select({ id: spanTable.id })
    .from(spanTable)
    .where(isOfIt)
    .orderBy(...ORDER)
    .limit(MAX_TRACE_SPANS)
  const failed = db
    .select({ id: spanTable.id })
    .from(spanTable)
    .where(sql`${isOfIt} and ${eq(spanTable.status, 'error')}`)
    .orderBy(...ORDER)
    .limit(MAX_TRACE_FAILURES)
  const spans = await db
    .select({ ...getTableColumns(spanTable), offsetMs: OFFSET_MS.mapWith(Number) })
    .from(spanTable)
    .where(inArray(spanTable.id, first.union(failed)))
    .orderBy(...ORDER)
  return spans.map(readableSpan)
}

/**
 * What else the trace left behind: log lines carrying its id, and error events whose SDK put it
 * in `contexts.trace`. Both are searched only around the trace's own time span, and a payload is
 * opened only when the id is somewhere in its text: opening all of an error storm takes seconds.
 */
export const getTraceContext = async (traceId: string): Promise<TraceContext> => {
  const spellings = spellingsOf(traceId)
  const sentId = traceId.toLowerCase()
  const [bounds] = (await db.execute(sql`
    select count(*)::int as spans, min(start_time) as started_at,
           max(start_time + duration_ms * interval '1 millisecond') as ended_at,
           array_agg(distinct project_id) as project_ids
    from span where ${inArray(spanTable.traceId, spellings)}`)) as Row[]
  if (!bounds?.started_at) return { spans: 0, logs: 0, errors: [], issues: 0 }

  const from = new Date(asDate(bounds.started_at).getTime() - TRACE_SLACK_MS).toISOString()
  const to = new Date(asDate(bounds.ended_at).getTime() + TRACE_SLACK_MS).toISOString()
  const projectIds = (bounds.project_ids as string[] | null) ?? []

  const [logRows, errorRows] = await Promise.all([
    db.execute(sql`
      select count(*)::int as logs from log_line
      where ${inArray(logLineTable.traceId, spellings)}
        and timestamp between ${from}::timestamp and ${to}::timestamp`),
    db.execute(sql`
      select (array_agg(e.id order by e.received_at))[1] as event_id,
             (array_agg(e.level order by e.received_at))[1] as level,
             min(e.received_at) as received_at, count(*)::int as count,
             e.issue_id, i.title, count(*) over ()::int as issues
      from event e join issue i on i.id = e.issue_id
      where e.received_at between ${from}::timestamp and ${to}::timestamp
        ${inProjects('e.project_id', projectIds)}
        and strpos(e.payload #>> '{}', ${sentId}) > 0
        and ${unwrappedJsonb(sql.raw('e.payload'))} -> 'contexts' -> 'trace' ->> 'trace_id' = ${sentId}
      group by e.issue_id, i.title
      order by min(e.received_at), count(*) desc, e.issue_id
      limit ${TRACE_CONTEXT_ERRORS}`),
  ])
  const [count] = logRows as Row[]
  const errors = errorRows as Row[]
  return {
    spans: Number(bounds.spans),
    logs: Number(count?.logs ?? 0),
    issues: Number(errors[0]?.issues ?? 0),
    errors: errors.map((row) => ({
      eventId: String(row.event_id),
      issueId: String(row.issue_id),
      title: withoutCredentials(Bun.stripANSI(String(row.title))),
      level: String(row.level),
      receivedAt: asDate(row.received_at),
      count: Number(row.count),
    })),
  }
}
