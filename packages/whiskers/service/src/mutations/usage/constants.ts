import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { sql } from 'drizzle-orm'
import type { UsageSource } from './types'

const { retentionDays, errorEventRetentionDays } = whiskersEnvConfig.telemetry

export const USAGE_SOURCES: UsageSource[] = [
  { kind: 'log', table: 'log_line', time: 'timestamp', hasProject: true, retentionDays },
  { kind: 'span', table: 'span', time: 'start_time', hasProject: true, retentionDays },
  {
    kind: 'event',
    table: 'event',
    time: 'received_at',
    hasProject: true,
    retentionDays: errorEventRetentionDays,
  },
  {
    kind: 'review',
    table: 'review',
    time: 'completed_at',
    hasProject: false,
    retentionDays: null,
    only: sql`status in ('completed', 'failed')`,
  },
]
