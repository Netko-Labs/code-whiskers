import { type Issue, issueTable, type Release, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  lt,
  or,
  type SQL,
  sql,
} from 'drizzle-orm'
import { resolvedWindowOf } from '../../releases'
import { FIRST_RELEASE, ISSUE_ROW_COLUMNS, toIssueRows } from '../tracker/issue-row'
import { encodeCursor } from '../tracker/utils'
import { OPEN_ISSUE_RANK, REGRESSED_RELEASE } from './constants'
import type { Neighbours, PageOf, ReleaseIssueListName, ReleaseIssuePage } from './types'

const isOpen = eq(issueTable.status, 'unresolved')
const isError = inArray(issueTable.level, ['error', 'fatal'])

/** Open or not, and how busy, as one number: a page can then start after any row. */
const RANK = sql`(${issueTable.eventCount} + case when ${isOpen} then ${OPEN_ISSUE_RANK}::bigint else 0 end)`
const rankOf = ({ status, eventCount }: Issue): number =>
  eventCount + (status === 'unresolved' ? OPEN_ISSUE_RANK : 0)

export async function neighboursOf(release: Release): Promise<Neighbours> {
  const columns = { version: releaseTable.version, firstSeen: releaseTable.firstSeen }
  const sameProject = eq(releaseTable.projectId, release.projectId)
  const [[previous], [next]] = await Promise.all([
    db
      .select(columns)
      .from(releaseTable)
      .where(and(sameProject, lt(releaseTable.firstSeen, release.firstSeen)))
      .orderBy(desc(releaseTable.firstSeen))
      .limit(1),
    db
      .select(columns)
      .from(releaseTable)
      .where(and(sameProject, gt(releaseTable.firstSeen, release.firstSeen)))
      .orderBy(asc(releaseTable.firstSeen))
      .limit(1),
  ])
  return { previous: previous ?? null, next: next ?? null }
}

function resolvedHere(release: Release, neighbours: Neighbours): SQL | undefined {
  const window = resolvedWindowOf(
    neighbours.previous?.firstSeen ?? null,
    release.firstSeen,
    neighbours.next?.firstSeen ?? null,
  )
  const at = (date: Date) => sql`${date.toISOString()}::timestamp`
  const inNext = and(
    isNotNull(issueTable.resolvedInRelease),
    window.nextFrom ? sql`${issueTable.resolvedAt} >= ${at(window.nextFrom)}` : undefined,
    sql`${issueTable.resolvedAt} < ${at(window.nextUntil)}`,
  )
  const inNow = and(
    sql`${issueTable.resolvedInRelease} is null`,
    sql`${issueTable.resolvedAt} >= ${at(window.nowFrom)}`,
    window.nowUntil ? sql`${issueTable.resolvedAt} < ${at(window.nowUntil)}` : undefined,
  )
  return and(eq(issueTable.status, 'resolved'), or(inNext, inNow))
}

const LISTS: Record<
  ReleaseIssueListName,
  (release: Release, neighbours: Neighbours) => SQL | undefined
> = {
  new: (release) => sql`${FIRST_RELEASE} = ${release.version}`,
  regressed: (release) =>
    and(isNotNull(issueTable.regressedAt), sql`${REGRESSED_RELEASE} = ${release.version}`),
  resolved: resolvedHere,
}

/** One page of what a release brought, reopened or resolved: open issues first, then the busiest. */
export async function releaseIssuePageOf(
  list: ReleaseIssueListName,
  release: Release,
  neighbours: Neighbours,
  { cursor, limit }: PageOf,
): Promise<ReleaseIssuePage> {
  const where = and(eq(issueTable.projectId, release.projectId), LISTS[list](release, neighbours))
  const after = cursor
    ? sql`(${RANK}, ${issueTable.id}) < (${cursor.value}::bigint, ${cursor.id}::uuid)`
    : undefined
  const [rows, [totals]] = await Promise.all([
    db
      .select(ISSUE_ROW_COLUMNS)
      .from(issueTable)
      .where(and(where, after))
      .orderBy(desc(RANK), desc(issueTable.id))
      .limit(limit + 1),
    db
      .select({
        all: count(),
        open: sql<number>`(count(*) filter (where ${isOpen}))::int`,
        openErrors: sql<number>`(count(*) filter (where ${isOpen} and ${isError}))::int`,
      })
      .from(issueTable)
      .where(where),
  ])
  const page = rows.slice(0, limit)
  const last = page.at(-1)?.issue
  return {
    issues: await toIssueRows(page, new Date()),
    nextCursor: rows.length > limit && last ? encodeCursor(rankOf(last), last.id) : null,
    total: totals?.all ?? 0,
    open: totals?.open ?? 0,
    openErrors: totals?.openErrors ?? 0,
  }
}
