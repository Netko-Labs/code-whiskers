import { DAY_MS, MINUTE_MS } from '../../shared/time'

export const LOG_PAGE = 200
/** Shares of a window to read, newest first: time has a BRIN index, which does not order rows. */
export const WINDOW_SLICES = [1024, 256, 64, 16, 4, 1]
export const TRACE_PAGE = 100
/** From its beginning on; a service that never ends its trace keeps adding to one for days. */
export const MAX_TRACE_SPANS = 10_000
/** Read along wherever they are in it, because a trace is opened to see what broke. */
export const MAX_TRACE_FAILURES = 100
/** The busiest; services named after a pod or a request would come by the thousand. */
export const MAX_SERVICES = 200
/** Of all projects together: how far back the last line of one is looked for among them. */
export const NEWEST_ROWS = 10_000
export const LOG_WINDOW_MS = 7 * DAY_MS
export const VOLUME_WINDOW_MS = DAY_MS
export const TRACE_WINDOW_MS = DAY_MS
export const STATS_WINDOW_MS = DAY_MS
export const LEVEL_BANDS = ['error', 'warn', 'info', 'debug'] as const
export const TRACE_CONTEXT_ERRORS = 20
/** How far past a window, or a trace's own spans, the rest of the trace is looked for. */
export const TRACE_SLACK_MS = 15 * MINUTE_MS
export const MIN_STEP_MS = 1_000
