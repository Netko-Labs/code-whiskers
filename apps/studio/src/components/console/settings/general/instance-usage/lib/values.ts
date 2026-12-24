import type { UsageLaneSpec } from './types'

/** Reviews first: they are what the instance is for, and what costs money. */
export const USAGE_LANES: UsageLaneSpec[] = [
  { kind: 'reviews', nouns: ['review', 'reviews'] },
  { kind: 'events', nouns: ['error', 'errors'] },
  { kind: 'logs', nouns: ['log line', 'log lines'] },
  { kind: 'spans', nouns: ['span', 'spans'] },
]
