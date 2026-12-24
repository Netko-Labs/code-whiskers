import type { RangePreset } from './types'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
export const DAY_MS = 24 * HOUR
/** The last moment the worker can be asked about. */
export const LAST_EPOCH_MS = Date.UTC(9999, 11, 31)

/** Older addresses carry a `tab`. Every parsed search names it, or the router puts it back. */
export const WITHOUT_TAB = { tab: undefined }

/** Shortest first. Which of them are offered depends on how long telemetry is kept. */
export const RANGE_PRESETS: RangePreset[] = [
  { key: '15m', label: 'Last 15 minutes', ms: 15 * MINUTE },
  { key: '1h', label: 'Last hour', ms: HOUR },
  { key: '6h', label: 'Last 6 hours', ms: 6 * HOUR },
  { key: '24h', label: 'Last 24 hours', ms: DAY_MS },
  { key: '7d', label: 'Last 7 days', ms: 7 * DAY_MS },
  { key: '14d', label: 'Last 14 days', ms: 14 * DAY_MS },
  { key: '30d', label: 'Last 30 days', ms: 30 * DAY_MS },
]
