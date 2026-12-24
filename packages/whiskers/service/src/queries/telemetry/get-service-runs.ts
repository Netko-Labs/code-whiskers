import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { asDate } from '../insights/utils'
import { scopeSql } from './conditions'
import type { ServiceRunRow, TelemetryScope, TimeWindow } from './types'
import { textOrNull } from './utils'

/** Each combination of what a service said about itself in the window, with its newest row. */
export const getServiceRuns = async (
  scope: TelemetryScope,
  window: TimeWindow,
): Promise<ServiceRunRow[]> => {
  const rows = (await db.execute(sql`
    select seen.*, project.repository
    from (
      select service, project_id, environment, version, owner, max(at) as last_seen
      from (
        select service, project_id, environment, version, owner, timestamp as at
        from log_line where ${scopeSql('timestamp', scope, window)}
        union all
        select service, project_id, environment, version, owner, start_time
        from span where ${scopeSql('start_time', scope, window)}
      ) said
      group by 1, 2, 3, 4, 5
    ) seen
    left join project on project.id = seen.project_id
    order by seen.last_seen desc`)) as Record<string, unknown>[]
  return rows.map((row) => ({
    service: String(row.service),
    environment: textOrNull(row.environment),
    version: textOrNull(row.version),
    owner: textOrNull(row.owner),
    repository: textOrNull(row.repository),
    lastSeen: asDate(row.last_seen),
  }))
}
