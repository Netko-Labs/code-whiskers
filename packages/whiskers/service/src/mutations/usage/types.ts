import type { USAGE_KINDS } from '@code-whiskers/whiskers-domain'
import type { SQL } from 'drizzle-orm'

export type UsageKind = (typeof USAGE_KINDS)[number]

export interface UsageSource {
  kind: UsageKind
  table: string
  /** When the row counts: its own time where the pages draw it by that, else when it arrived. */
  time: string
  hasProject: boolean
  /** Null when retention never deletes these rows. */
  retentionDays: number | null
  /** Which rows count, when not all do. What it says of a row must not change back: counts only grow. */
  only?: SQL
}
