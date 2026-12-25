import { eventTable, issueTable, projectTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, gt, inArray, lte, ne, sql } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import { columnWithoutCredentials } from '../shared/credentials'
import { clip } from '../shared/words'
import { UNTITLED_EVENT } from '../tracker'
import { PREVIEW_RECENT, PREVIEW_STEP_MS, PREVIEW_TITLE_MAX, REVIEW_TRIGGERS } from './constants'
import { eventFilters, reviewFilters } from './scope'
import type {
  AlertCondition,
  AlertSubjectKind,
  PreviewExample,
  PreviewFiring,
  PreviewHistory,
  TimeRange,
} from './types'
import { historyBuckets } from './utils'

/** `GROUP BY` must repeat the select expression exactly, so its numbers are inlined, not bound. */
const bucketOf = (column: AnyPgColumn, since: Date) =>
  sql<number>`floor((extract(epoch from ${column}) - ${sql.raw(String(since.getTime() / 1000))}) / ${sql.raw(String(PREVIEW_STEP_MS / 1000))})::int`

async function volumes(condition: AlertCondition, isReview: boolean, range: TimeRange) {
  const { since, until } = range
  const table = isReview ? reviewTable : eventTable
  const column = isReview ? reviewTable.completedAt : eventTable.receivedAt
  // A push that a newer one replaced ends too, but nobody read it.
  const filters = isReview
    ? [...reviewFilters(condition), ne(reviewTable.status, 'superseded')]
    : eventFilters(condition)
  const bucket = bucketOf(column, since)
  const rows = await db
    .select({ bucket, value: count() })
    .from(table)
    .where(and(gt(column, since), lte(column, until), ...filters))
    .groupBy(bucket)
  return new Map(rows.map((row) => [Number(row.bucket), row.value]))
}

/** What the rule would have read over the range, with the moments it would have fired on it. */
export async function historyOf(
  condition: AlertCondition,
  firings: PreviewFiring[],
  range: TimeRange,
): Promise<PreviewHistory> {
  const isReview = REVIEW_TRIGGERS.some((trigger) => condition.triggers.includes(trigger))
  const length = Math.ceil((range.until.getTime() - range.since.getTime()) / PREVIEW_STEP_MS)
  return {
    unit: isReview ? 'reviews' : 'events',
    stepMs: PREVIEW_STEP_MS,
    buckets: historyBuckets(
      await volumes(condition, isReview, range),
      firings,
      range.since,
      PREVIEW_STEP_MS,
      length,
    ),
  }
}

async function titlesOf(kind: AlertSubjectKind, refs: string[]): Promise<Map<string, string>> {
  if (refs.length === 0) return new Map()
  if (kind === 'review') {
    const rows = await db
      .select({
        id: reviewTable.id,
        title: sql<string>`${reviewTable.owner} || '/' || ${reviewTable.repo} || '#' || ${reviewTable.prNumber} || coalesce(' · ' || ${reviewTable.title}, '')`,
      })
      .from(reviewTable)
      .where(inArray(reviewTable.id, refs))
    return new Map(rows.map((row) => [row.id, row.title]))
  }
  const table = kind === 'issue' ? issueTable : projectTable
  const title = kind === 'issue' ? columnWithoutCredentials(issueTable.title) : projectTable.name
  const rows = await db.select({ id: table.id, title }).from(table).where(inArray(table.id, refs))
  return new Map(rows.map((row) => [row.id, row.title]))
}

/** The last few it would have sent, by name: a count alone says nothing about noise. */
export async function recentOf(firings: PreviewFiring[]): Promise<PreviewExample[]> {
  const last = [...firings].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, PREVIEW_RECENT)
  const refs = (kind: AlertSubjectKind) =>
    last.filter((firing) => firing.kind === kind).map((firing) => firing.ref)
  const titles = new Map([
    ...(await titlesOf('issue', refs('issue'))),
    ...(await titlesOf('project', refs('project'))),
    ...(await titlesOf('review', refs('review'))),
  ])
  return last.flatMap((firing) => {
    const title = titles.get(firing.ref)
    if (title === undefined) return []
    return [{ ...firing, title: clip(title.trim() || UNTITLED_EVENT, PREVIEW_TITLE_MAX) }]
  })
}
