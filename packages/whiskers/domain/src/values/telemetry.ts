export const TELEMETRY_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const
export const TRACE_SORTS = ['recent', 'slowest'] as const
export const LOG_PATTERN_SORTS = ['recent', 'frequent'] as const
export const MAX_ATTRIBUTE_FILTERS = 10
export const MIN_BUCKETS = 6
export const MAX_BUCKETS = 120
export const MAX_LOG_PAGE = 500
export const MAX_TRACE_PAGE = 200
export const MAX_SPAN_EVENTS = 32
/** What a service says about itself: in `attributes` under these names, and in a column each. */
export const ENVIRONMENT_ATTRIBUTE = 'deployment.environment.name'
export const VERSION_ATTRIBUTE = 'service.version'
export const OWNER_ATTRIBUTE = 'service.owner'
