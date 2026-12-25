import { type UsageDay, usageDayTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, gte, lte, sql } from 'drizzle-orm'
import { DAY_MS } from '../../shared/time'
import type { UsageEntry } from './types'

const dayOf = (at: Date): string => at.toISOString().slice(0, 10)

/** One entry per UTC day, oldest first; the last one is today, counted up to the last pass. */
export const getUsage = async (days: number, now = new Date()): Promise<UsageEntry[]> => {
  const asked = Array.from({ length: days }, (_, index) =>
    dayOf(new Date(now.getTime() - (days - 1 - index) * DAY_MS)),
  )
  const rows = await db
    .select({
      day: usageDayTable.day,
      kind: usageDayTable.kind,
      count: sql`sum(${usageDayTable.count})`.mapWith(Number),
    })
    .from(usageDayTable)
    .where(and(gte(usageDayTable.day, asked[0] ?? dayOf(now)), lte(usageDayTable.day, dayOf(now))))
    .groupBy(usageDayTable.day, usageDayTable.kind)

  return asked.map((day) => {
    const countOf = (kind: UsageDay['kind']) =>
      rows.find((row) => row.day === day && row.kind === kind)?.count ?? null
    return {
      day,
      events: countOf('event'),
      logs: countOf('log'),
      spans: countOf('span'),
      reviews: countOf('review'),
    }
  })
}
