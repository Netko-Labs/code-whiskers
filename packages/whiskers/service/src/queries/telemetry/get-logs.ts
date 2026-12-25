import { type LogLine, logLineTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, gte, sql } from 'drizzle-orm'
import { bucketSql, logConditions } from './conditions'
import { LOG_PAGE, LOG_WINDOW_MS, VOLUME_WINDOW_MS } from './constants'
import { readableLine } from './readable'
import type { LogFilter, LogPage, LogVolume, VolumeRow } from './types'
import { bucketPlan, fillVolume, sliceStarts, windowOf } from './utils'

const POSITION = sql`(${logLineTable.timestamp}, ${logLineTable.id})`

const timeOf = async (id: number): Promise<Date | undefined> => {
  const [line] = await db
    .select({ timestamp: logLineTable.timestamp })
    .from(logLineTable)
    .where(eq(logLineTable.id, id))
  return line?.timestamp
}

/** Newest first by the line's own time; `before` is the id of the last line already read. */
export const getLogs = async (page: LogPage): Promise<LogLine[]> => {
  const window = windowOf(page.from, page.to, LOG_WINDOW_MS)
  const limit = page.limit ?? LOG_PAGE
  const where = logConditions(page, window)
  if (page.before) {
    const reached = await timeOf(page.before)
    // Expired since the last page, and everything older with it.
    if (!reached) return []
    window.to = reached
    where.push(
      sql`${POSITION} < (select last.timestamp, last.id from log_line last where last.id = ${page.before})`,
    )
  }

  let lines: LogLine[] = []
  for (const start of sliceStarts(window)) {
    lines = await db
      .select()
      .from(logLineTable)
      .where(and(...where, gte(logLineTable.timestamp, start)))
      .orderBy(desc(logLineTable.timestamp), desc(logLineTable.id))
      .limit(limit)
    if (lines.length === limit) break
  }
  return lines.map(readableLine)
}

/** Lines per bucket and level band over the window: the explorer's histogram. */
export const getLogVolume = async (filter: LogFilter, buckets: number): Promise<LogVolume> => {
  const plan = bucketPlan(windowOf(filter.from, filter.to, VOLUME_WINDOW_MS), buckets)
  const rows = (await db
    .select({
      bucket: bucketSql(sql`${logLineTable.timestamp}`, plan.from, plan.stepMs),
      level: logLineTable.level,
      count: sql<number>`count(*)::int`,
    })
    .from(logLineTable)
    .where(and(...logConditions({ ...filter, to: plan.to }, plan)))
    .groupBy(sql`1`, sql`2`)) as VolumeRow[]
  return { from: plan.from, to: plan.to, stepMs: plan.stepMs, buckets: fillVolume(rows, plan) }
}
