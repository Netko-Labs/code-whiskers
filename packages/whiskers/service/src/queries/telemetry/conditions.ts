import { logLineTable, TELEMETRY_LEVELS } from '@code-whiskers/whiskers-domain'
import { eq, gte, ilike, inArray, lt, notInArray, type SQL, sql } from 'drizzle-orm'
import { unwrappedJsonb } from '../../shared/jsonb'
import { containsPattern, inList, inProjects } from '../shared/sql'
import { TRACE_SLACK_MS } from './constants'
import type { LogFilter, TelemetryLevel, TelemetryScope, TimeWindow, TraceFilter } from './types'
import { isStructured, spellingsOf, storedLevels } from './utils'

/** `->>` prints an object with its own spacing, so a structured value is compared as jsonb. */
function hasAttribute(key: string, value: string): SQL {
  const attributes = unwrappedJsonb(logLineTable.attributes)
  return isStructured(value)
    ? sql`${attributes} -> ${key} = (${value}::text)::jsonb`
    : sql`${attributes} ->> ${key} = ${value}`
}

/** A word that is no level of ours is charted as info, so a filter on info has to find it. */
function isOfLevels(levels: TelemetryLevel[]): SQL {
  if (!levels.includes('info')) return inArray(logLineTable.level, storedLevels(levels))
  const others = TELEMETRY_LEVELS.filter((level) => !levels.includes(level))
  return notInArray(logLineTable.level, storedLevels(others))
}

/** Its message says it, or it is a line of the trace with that id. */
function isAbout(text: string): SQL {
  const says = ilike(logLineTable.message, containsPattern(text))
  return sql`(${says} or ${inArray(logLineTable.traceId, spellingsOf(text))})`
}

/** The explorer's filter as WHERE terms; the upper bound only applies when the caller set one. */
export function logConditions(filter: LogFilter, window: TimeWindow): SQL[] {
  const where: SQL[] = [gte(logLineTable.timestamp, window.from)]
  if (filter.to) where.push(lt(logLineTable.timestamp, window.to))
  if (filter.projectIds) where.push(inArray(logLineTable.projectId, filter.projectIds))
  if (filter.service) where.push(eq(logLineTable.service, filter.service))
  if (filter.levels?.length) where.push(isOfLevels(filter.levels))
  if (filter.query) where.push(isAbout(filter.query))
  if (filter.traceId) where.push(inArray(logLineTable.traceId, spellingsOf(filter.traceId)))
  if (filter.spanId) where.push(inArray(logLineTable.spanId, spellingsOf(filter.spanId)))
  if (filter.environment) where.push(eq(logLineTable.environment, filter.environment))
  for (const [key, value] of Object.entries(filter.attrs ?? {})) {
    where.push(hasAttribute(key, value))
  }
  return where
}

/** The scope as raw SQL over `log_line` or `span`; an end the caller left open stays open. */
export function scopeSql(
  time: 'timestamp' | 'start_time',
  scope: TelemetryScope,
  window: TimeWindow,
): SQL {
  const column = sql.raw(time)
  return sql`${column} >= ${window.from.toISOString()}::timestamp
    ${scope.to ? sql`and ${column} < ${window.to.toISOString()}::timestamp` : sql``}
    ${scope.environment ? sql`and environment = ${scope.environment}` : sql``}
    ${inProjects('project_id', scope.projectIds)}`
}

/** Bucket index of `column` in a plan starting at `from`, for raw SQL. */
export function bucketSql(column: SQL | string, from: Date, stepMs: number): SQL {
  const target = typeof column === 'string' ? sql.raw(column) : column
  return sql`floor(extract(epoch from (${target} - ${from.toISOString()}::timestamp)) * 1000 / ${stepMs})::int`
}

/** Where a window's traces are read: past both ends, so one across an end keeps its spans. */
export function traceReach({ from, to }: TimeWindow): TimeWindow {
  return {
    from: new Date(from.getTime() - TRACE_SLACK_MS),
    to: new Date(to.getTime() + TRACE_SLACK_MS),
  }
}

/**
 * One row per trace, from its spans within `reach`. Service and environment pick the traces that
 * touched them, never which of their spans count; `is_failed` tells whether one failed there.
 */
export function tracesSql(filter: TraceFilter, reach: TimeWindow): SQL {
  const { service, environment, ...scope } = filter
  const inReach = scopeSql('start_time', scope, reach)
  const there = sql`
    ${service ? sql`and service = ${service}` : sql``}
    ${environment ? sql`and environment = ${environment}` : sql``}`
  const touched = sql`and trace_id in (select trace_id from span where ${inReach} ${there})`
  return sql`
    select trace_id,
           min(start_time) as started_at,
           (extract(epoch from (max(start_time + duration_ms * interval '1 millisecond') - min(start_time))) * 1000)::double precision as duration_ms,
           count(*)::int as spans,
           count(*) filter (where status = 'error')::int as errors,
           bool_or(status = 'error' ${there}) as is_failed,
           (array_agg(name order by (parent_span_id is null) desc, start_time asc))[1] as root_name,
           (array_agg(service order by (parent_span_id is null) desc, start_time asc))[1] as root_service
    from span
    where ${inReach} ${service || environment ? touched : sql``}
    group by trace_id`
}

/** When a trace must have begun and what it must look like, over the rows of `tracesSql`. */
export function traceConditions(filter: TraceFilter, window: TimeWindow): SQL {
  return sql`started_at >= ${window.from.toISOString()}::timestamp
    ${filter.to ? sql`and started_at < ${window.to.toISOString()}::timestamp` : sql``}
    ${filter.query ? sql`and (trace_id in (${inList(spellingsOf(filter.query))}) or root_name ilike ${containsPattern(filter.query)})` : sql``}
    ${filter.hasErrors ? sql`and is_failed` : sql``}
    ${filter.minMs ? sql`and duration_ms >= ${filter.minMs}` : sql``}`
}
