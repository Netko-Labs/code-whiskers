import { sql } from 'drizzle-orm'

export const MINUTE_MS = 60 * 1000
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS
export const TREND_DAYS = 14
export const NEW_ISSUE_WINDOW_MS = 7 * DAY_MS
export const REGRESSED_WINDOW_MS = 7 * DAY_MS
export const SPIKE_BASELINE_HOURS = 7 * 24
export const SPIKE_MIN_EVENTS = 10
export const SPIKE_FACTOR = 10
export const TAG_SAMPLE_EVENTS = 1_000
export const TOP_TAG_KEYS = 10
export const TOP_TAG_VALUES = 5
export const BREAKDOWN_LIMIT = 20
/** Whoever holds a DSN can make names up without end; no team runs this many. */
export const ENVIRONMENT_LIMIT = 2_000
export const TRACE_LOG_LIMIT = 50
/** Log lines are found by time, not by trace id: look this far either side of the event. */
export const TRACE_LOG_WINDOW_MS = 15 * MINUTE_MS
/** Bucket width and count per overview range: enough points for a chart, few enough for a spark. */
export const OVERVIEW_WINDOWS = {
  '24h': { stepMs: HOUR_MS, length: 24 },
  '7d': { stepMs: 6 * HOUR_MS, length: 28 },
  '30d': { stepMs: DAY_MS, length: 30 },
} as const
export const HISTOGRAM_WINDOWS = {
  '24h': { stepMs: HOUR_MS, length: 24 },
  '14d': { stepMs: DAY_MS, length: TREND_DAYS },
} as const
/** Newest first past this many: the chart draws one mark per bucket, not one per deploy. */
export const OVERVIEW_DEPLOYS = 200
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * bun-sql writes jsonb as a JSON string scalar; rows written by other clients are objects. Null for
 * a text that escapes a NUL or half a surrogate pair, which ingest once let in: jsonb refuses it,
 * and that would fail the query for every other event too.
 */
export const EVENT_PAYLOAD = sql.raw(
  String.raw`(case
    when jsonb_typeof(payload) <> 'string' then payload
    when payload #>> '{}' !~ '(^|[^\\])(\\\\)*\\u(0000|d[89a-f])' then (payload #>> '{}')::jsonb
  end)`,
)
