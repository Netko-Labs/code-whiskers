import type { REFUSED_KINDS, USAGE_KINDS } from '@code-whiskers/whiskers-domain'
import type { SQL } from 'drizzle-orm'
import type { RetentionDays } from '../../limits'

type UsageKind = (typeof USAGE_KINDS)[number]

export interface UsageSource {
  kind: UsageKind
  table: string
  /** When the row counts: its own time where the pages draw it by that, else when it arrived. */
  time: string
  hasProject: boolean
  /** Which retention deletes these rows; null when none does. */
  keptAs: keyof RetentionDays | null
  /** Which rows count, when not all do. What it says of a row must not change back: counts only grow. */
  only?: SQL
}

/** Requests of one project turned away on one UTC day. */
export interface Refusals {
  day: string
  projectId: string
  signal: keyof typeof REFUSED_KINDS
  count: number
}
