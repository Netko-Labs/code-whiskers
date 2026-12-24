import type { UsageLaneSpec } from './types'

/** Reviews first: they are what the instance is for, and what costs money. */
export const USAGE_LANES: UsageLaneSpec[] = [
  { kind: 'reviews', noun: 'review' },
  { kind: 'events', noun: 'error' },
  { kind: 'logs', noun: 'log line' },
  { kind: 'spans', noun: 'span' },
]
