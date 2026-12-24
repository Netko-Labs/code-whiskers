import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { asDate, inProjects } from '../insights/utils'
import type { LatestTelemetry } from './types'

/**
 * When the newest line and span were from; null means nothing was ever sent. The newest is the
 * last to arrive, which the primary key answers without a scan; once retention has taken all of
 * them, the usage count still knows their last day.
 */
export const getLatestTelemetry = async (projectIds?: string[]): Promise<LatestTelemetry> => {
  const inScope = inProjects('project_id', projectIds)
  const lastDay = (kind: 'log' | 'span') =>
    sql`(select max(day)::timestamp from usage_day where kind = ${kind} and count > 0 ${inScope})`
  const [row] = (await db.execute(sql`
    select
      coalesce(
        (select timestamp from log_line where true ${inScope} order by id desc limit 1),
        ${lastDay('log')}
      ) as last_log_at,
      coalesce(
        (select start_time from span where true ${inScope} order by id desc limit 1),
        ${lastDay('span')}
      ) as last_span_at`)) as Record<string, unknown>[]
  return {
    lastLogAt: row?.last_log_at ? asDate(row.last_log_at) : null,
    lastSpanAt: row?.last_span_at ? asDate(row.last_span_at) : null,
  }
}
