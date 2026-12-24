import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { retentionDays } from '../../limits'
import { USAGE_SOURCES } from './constants'
import type { UsageSource } from './types'

const countDays = async (
  source: UsageSource,
  keptDays: number | null,
  now: Date,
): Promise<void> => {
  const today = sql`${now.toISOString()}::timestamp::date`
  const time = sql.identifier(source.time)
  const table = sql.identifier(source.table)
  // Retention already took part of its oldest day: a count of the rest would read as a quiet day.
  const oldestWhole =
    keptDays === null
      ? sql`min(${time})::date`
      : sql`greatest(min(${time})::date, ${today} - ${keptDays}::int + 1)`
  await db.execute(sql`
    with since as (
      select coalesce(
        (select least(max(day), ${today} - 1) from usage_day
         where kind = ${source.kind} and day <= ${today} having count(*) > 0),
        (select least(${oldestWhole}, ${today}) from ${table} having count(*) > 0),
        ${today}
      ) as day
    ),
    counted as (
      select ${time}::date as day, ${source.hasProject ? sql`project_id` : sql`''`} as project_id,
             count(*) as count
      from ${table}
      where ${time} >= (select day from since) and ${time} < ${today} + 1
        and ${source.only ?? sql`true`}
      group by 1, 2
      union all
      select since.day + step, '', 0 from since, generate_series(0, ${today} - since.day) step
    )
    insert into usage_day (day, kind, project_id, count, updated_at)
    select day, ${source.kind}::text, project_id, sum(count), ${now.toISOString()}::timestamp
    from counted group by day, project_id
    on conflict (day, kind, project_id) do update
      set count = greatest(usage_day.count, excluded.count), updated_at = excluded.updated_at`)
}

/**
 * Counts every kind of row per UTC day, from the last day already counted: yesterday and today
 * as a rule, further back after the worker was down, all that is still stored the first time.
 * A counted day keeps a row even at zero, and its count only grows, because retention and
 * deleted projects take rows away. Until studio says how long rows are kept none expires, so what
 * would expire waits for a later pass.
 */
export const rollUpUsage = async (now = new Date()): Promise<void> => {
  const kept = await retentionDays()
  for (const source of USAGE_SOURCES) {
    if (source.keptAs === null) await countDays(source, null, now)
    else if (kept) await countDays(source, kept[source.keptAs], now)
  }
}
