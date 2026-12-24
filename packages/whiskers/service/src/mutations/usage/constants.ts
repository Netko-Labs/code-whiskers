import { sql } from 'drizzle-orm'
import type { UsageSource } from './types'

export const USAGE_SOURCES: UsageSource[] = [
  { kind: 'log', table: 'log_line', time: 'timestamp', hasProject: true, keptAs: 'telemetry' },
  { kind: 'span', table: 'span', time: 'start_time', hasProject: true, keptAs: 'telemetry' },
  { kind: 'event', table: 'event', time: 'received_at', hasProject: true, keptAs: 'errors' },
  {
    kind: 'review',
    table: 'review',
    time: 'completed_at',
    hasProject: false,
    keptAs: null,
    only: sql`status in ('completed', 'failed')`,
  },
]
