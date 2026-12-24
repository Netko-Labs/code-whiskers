import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { asDate } from '../insights/utils'
import { scopeSql } from './conditions'
import { MAX_SERVICES, STATS_WINDOW_MS } from './constants'
import { getServiceRuns } from './get-service-runs'
import type { ServiceSummary, TelemetryScope } from './types'
import { environmentsOf, numberOrNull, windowOf } from './utils'

/** The services that logged or traced in the window (the last day unless asked). */
export const getServices = async (scope: TelemetryScope = {}): Promise<ServiceSummary[]> => {
  const window = windowOf(scope.from, scope.to, STATS_WINDOW_MS)
  const [counted, runs] = await Promise.all([
    db.execute(sql`
      with logs as (
        select service, count(*) as logs,
               count(*) filter (where level in ('ERROR', 'FATAL')) as log_errors,
               max(timestamp) as last_log
        from log_line where ${scopeSql('timestamp', scope, window)} group by service
      ),
      spans as (
        select service, count(*) as spans,
               count(*) filter (where status = 'error') as span_errors,
               percentile_cont(0.5) within group (order by duration_ms) as p50,
               percentile_cont(0.95) within group (order by duration_ms) as p95,
               max(start_time) as last_span
        from span where ${scopeSql('start_time', scope, window)} group by service
      ),
      busiest as (
        select coalesce(l.service, s.service) as service,
               coalesce(l.logs, 0) as logs, coalesce(l.log_errors, 0) as log_errors,
               coalesce(s.spans, 0) as spans, coalesce(s.span_errors, 0) as span_errors,
               s.p50, s.p95, greatest(l.last_log, s.last_span) as last_seen
        from logs l full outer join spans s on s.service = l.service
        order by coalesce(l.logs, 0) + coalesce(s.spans, 0) desc, 1
        limit ${MAX_SERVICES}
      )
      select * from busiest order by log_errors + span_errors desc, service`),
    getServiceRuns(scope, window),
  ])
  return (counted as Record<string, unknown>[]).map((row) => ({
    service: String(row.service),
    logs: Number(row.logs),
    logErrors: Number(row.log_errors),
    spans: Number(row.spans),
    spanErrors: Number(row.span_errors),
    p50Ms: numberOrNull(row.p50),
    p95Ms: numberOrNull(row.p95),
    lastSeen: row.last_seen ? asDate(row.last_seen) : null,
    environments: environmentsOf(runs.filter((run) => run.service === row.service)),
  }))
}
