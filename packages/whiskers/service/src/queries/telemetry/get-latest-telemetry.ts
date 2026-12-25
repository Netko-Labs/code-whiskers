import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { asDate, inProjects, type Row } from '../shared/sql'
import { NEWEST_ROWS } from './constants'
import type { LatestTelemetry } from './types'

/**
 * When the newest line and span were from; null means nothing was ever sent. The newest is the
 * last to arrive, which the primary key finds among the newest rows of all. Who sent nothing among
 * those would have it walk through everybody's, so there the project says when it last heard
 * something, and the usage count for one whose rows were gone before projects did.
 */
export const getLatestTelemetry = async (projectIds?: string[]): Promise<LatestTelemetry> => {
  const inScope = inProjects('project_id', projectIds)
  const newest = (table: 'log_line' | 'span', time: 'timestamp' | 'start_time') =>
    sql`(
      select ${sql.identifier(time)} from ${sql.identifier(table)}
      where id > (select max(id) from ${sql.identifier(table)}) - ${NEWEST_ROWS} ${inScope}
      order by id desc limit 1
    )`
  const heard = (mark: 'last_log_at' | 'last_span_at') =>
    sql`(select max(${sql.identifier(mark)}) from project where true ${inProjects('id', projectIds)})`
  const lastDay = (kind: 'log' | 'span') =>
    sql`(select max(day)::timestamp from usage_day where kind = ${kind} and count > 0 ${inScope})`
  const [row] = (await db.execute(sql`
    select
      coalesce(${newest('log_line', 'timestamp')}, ${heard('last_log_at')}, ${lastDay('log')})
        as last_log_at,
      coalesce(${newest('span', 'start_time')}, ${heard('last_span_at')}, ${lastDay('span')})
        as last_span_at`)) as Row[]
  return {
    lastLogAt: row?.last_log_at ? asDate(row.last_log_at) : null,
    lastSpanAt: row?.last_span_at ? asDate(row.last_span_at) : null,
  }
}
