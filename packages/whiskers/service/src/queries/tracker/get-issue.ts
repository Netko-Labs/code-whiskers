import { eventTable, type HistogramPeriod, issueTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, desc, eq, isNotNull, min, sql } from 'drizzle-orm'
import { isUuid } from '../shared/ids'
import type { Row } from '../shared/sql'
import { denseSeries } from '../shared/trend'
import { BREAKDOWN_LIMIT, HISTOGRAM_WINDOWS } from './constants'
import { ISSUE_ROW_COLUMNS, toIssueRows } from './issue-row'
import { getIssueTags } from './issue-tags'
import type { BucketWindow, HistogramBucket, IssueDetail, NamedCount, ReleaseCount } from './types'
import { bucketWindowOf } from './utils'

async function environmentsOf(issueId: string): Promise<NamedCount[]> {
  const rows = await db
    .select({ name: eventTable.environment, count: count() })
    .from(eventTable)
    .where(and(eq(eventTable.issueId, issueId), isNotNull(eventTable.environment)))
    .groupBy(eventTable.environment)
    .orderBy(desc(count()))
    .limit(BREAKDOWN_LIMIT)
  return rows.map((row) => ({ name: row.name ?? '', count: row.count }))
}

async function releasesOf(issueId: string): Promise<ReleaseCount[]> {
  const rows = await db
    .select({ name: eventTable.release, count: count(), firstSeen: min(eventTable.receivedAt) })
    .from(eventTable)
    .where(and(eq(eventTable.issueId, issueId), isNotNull(eventTable.release)))
    .groupBy(eventTable.release)
    .orderBy(desc(min(eventTable.receivedAt)))
    .limit(BREAKDOWN_LIMIT)
  return rows.map((row) => ({
    name: row.name ?? '',
    count: row.count,
    firstSeen: row.firstSeen ?? new Date(0),
  }))
}

/** Buckets are dense, oldest first; the last one is still filling. */
async function histogramOf(
  issueId: string,
  { start, stepMs, length }: BucketWindow,
): Promise<HistogramBucket[]> {
  const from = start.toISOString()
  const rows = (await db.execute(sql`
    select floor(extract(epoch from (received_at - ${from}::timestamp)) / ${stepMs / 1000})::int
      as bucket, count(*)::int as n
    from event
    where issue_id = ${issueId} and received_at >= ${from}::timestamp
    group by 1`)) as Row[]
  const series = denseSeries(
    length,
    rows.map((row) => ({ bucket: Number(row.bucket), count: Number(row.n) })),
  )
  return series.map((value, index) => ({
    bucket: new Date(start.getTime() + index * stepMs),
    count: value,
  }))
}

/** `offset` is the reader's, in minutes west of UTC: a day in the histogram is their day. */
export const getIssue = async (
  issueId: string,
  period: HistogramPeriod,
  offset = 0,
): Promise<IssueDetail | null> => {
  if (!isUuid(issueId)) return null
  const [row] = await db
    .select(ISSUE_ROW_COLUMNS)
    .from(issueTable)
    .where(eq(issueTable.id, issueId))
    .limit(1)
  if (!row) return null

  const now = new Date()
  const [[issue], environments, releases, tags, histogram] = await Promise.all([
    toIssueRows([row], now),
    environmentsOf(issueId),
    releasesOf(issueId),
    getIssueTags(issueId),
    histogramOf(issueId, bucketWindowOf(HISTOGRAM_WINDOWS[period], now, offset)),
  ])
  if (!issue) return null
  return { issue, environments, releases, tags, histogram }
}
