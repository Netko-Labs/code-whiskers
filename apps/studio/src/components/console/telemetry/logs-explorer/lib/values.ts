import type { RangeKey } from '../../shared/telemetry-time'
import type { LogSearch } from './types'

export const LOG_RANGE_FALLBACK: RangeKey = '1h'
export const VOLUME_BUCKETS = 60
export const MAX_ATTRS = 10
/** While the socket is down: how often the newest lines, and what is counted over them, are asked. */
export const TAIL_FALLBACK_MS = 5_000
export const COUNT_FALLBACK_MS = 15_000

export const NO_LOG_FILTERS: Partial<LogSearch> = {
  q: undefined,
  service: undefined,
  environment: undefined,
  levels: undefined,
  attrs: undefined,
  traceId: undefined,
}

/** Old `?tab=` links: 1 was errors, 2 warnings. */
export const LEGACY_TAB_LEVELS = {
  1: ['error', 'fatal'],
  2: ['warn'],
} as const

/** Names people type, and exporters send, for what the explorer has a filter of its own for. */
export const TRACE_KEYS = ['trace', 'trace_id', 'traceid']
export const LEVEL_KEYS = ['level', 'severity']
export const SERVICE_KEYS = ['service', 'service.name']
export const ENVIRONMENT_KEYS = [
  'env',
  'environment',
  'deployment.environment',
  'deployment.environment.name',
]

/** `status:`, before its value is typed. */
export const UNFINISHED_KEY = /^[\w.-]+:$/
