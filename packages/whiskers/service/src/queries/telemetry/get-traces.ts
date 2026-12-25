import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { withoutCredentials } from '../../shared/credentials'
import { asDate, inProjects, type Row } from '../shared/sql'
import { traceConditions, traceReach, tracesSql } from './conditions'
import { TRACE_PAGE, TRACE_WINDOW_MS } from './constants'
import type { TimeWindow, TracePage, TraceSummary } from './types'
import { sliceStarts, windowOf } from './utils'

/** When the trace to go on from began, as the list it was read from has it. */
const startOf = async (page: TracePage, window: TimeWindow): Promise<Date | undefined> => {
  const { before, projectIds, to } = page
  const rows = await db.execute(sql`
    select started_at from (${tracesSql({ projectIds, to }, traceReach(window))}) traces
    where trace_id = ${before}`)
  const [trace] = rows as Row[]
  return trace && asDate(trace.started_at)
}

/** The traces that began in the window, or only in its newest end when `from` is later. */
const readTraces = async (
  page: TracePage,
  window: TimeWindow,
  limit: number,
  from = window.from,
): Promise<TraceSummary[]> => {
  const reach = traceReach(window)
  const isSlice = from > window.from
  // Asked per trace as an expression, which the planner cannot turn into a scan of the table.
  const wasRunning = sql`(
    select true from span earlier
    where earlier.trace_id = traces.trace_id
      and earlier.start_time >= ${reach.from.toISOString()}::timestamp
      and earlier.start_time < ${from.toISOString()}::timestamp
      ${inProjects('earlier.project_id', page.projectIds)}
    limit 1)`
  const measure = sql.raw(page.sort === 'slowest' ? 'duration_ms' : 'started_at')
  const rows = (await db.execute(sql`
    with traces as (${tracesSql(page, isSlice ? { ...reach, from } : reach)})
    select * from traces
    where ${traceConditions(page, { ...window, from })}
      ${isSlice ? sql`and ${wasRunning} is null` : sql``}
      ${page.before ? sql`and (${measure}, trace_id) < (select ${measure}, trace_id from traces where trace_id = ${page.before})` : sql``}
    order by ${measure} desc, trace_id desc
    limit ${limit}`)) as Row[]
  return rows.map((row) => ({
    traceId: String(row.trace_id),
    rootName: withoutCredentials(String(row.root_name)),
    rootService: String(row.root_service),
    startedAt: asDate(row.started_at),
    durationMs: Number(row.duration_ms),
    spans: Number(row.spans),
    errors: Number(row.errors),
  }))
}

/**
 * One row per trace in the window: its root operation, span count and wall time. `before` is the
 * id of the last trace already read, in the same order and window.
 */
export const getTraces = async (page: TracePage): Promise<TraceSummary[]> => {
  const window = windowOf(page.from, page.to, TRACE_WINDOW_MS)
  const limit = page.limit ?? TRACE_PAGE
  // The slowest can be anywhere in the window; the newest are at its end, so that is read first.
  if (page.sort === 'slowest') return await readTraces(page, window, limit)

  const reached = page.before ? await startOf(page, window) : undefined
  if (page.before && !reached) return []
  let traces: TraceSummary[] = []
  for (const from of sliceStarts({ from: window.from, to: reached ?? window.to })) {
    traces = await readTraces(page, window, limit, from)
    if (traces.length === limit) break
  }
  return traces
}
