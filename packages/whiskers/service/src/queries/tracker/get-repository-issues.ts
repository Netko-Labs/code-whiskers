import { issueTable, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, gt, isNotNull, sql } from 'drizzle-orm'
import { columnWithoutCredentials } from '../../shared/credentials'
import { DAY_MS } from '../../shared/time'
import { culpritFrameOf } from '../../tracker'
import { inList, type Row } from '../shared/sql'
import { EVENT_PAYLOAD } from './constants'
import type { RaisedIn, RepositoryIssue } from './types'

const WINDOW_MS = 14 * DAY_MS
const LIMIT = 200

/**
 * The culprit is a label, which Node's SDK has as `auth:otp.ts` and Go's as a package. The newest
 * event says which file that is.
 */
async function raisedInOf(issueIds: string[]): Promise<Map<string, RaisedIn>> {
  if (issueIds.length === 0) return new Map()
  const rows = (await db.execute(sql`
    select issue.id, coalesce(
      newest.p -> 'exception' -> 'values' -> -1, newest.p -> 'exception' -> -1
    ) -> 'stacktrace' as stacktrace
    from issue cross join lateral (
      select ${EVENT_PAYLOAD} as p from event
      where issue_id = issue.id
      order by received_at desc
      limit 1
    ) newest
    where issue.id in (${inList(issueIds)})`)) as Row[]
  return new Map(
    rows.flatMap((row): [string, RaisedIn][] => {
      const frame = culpritFrameOf(row.stacktrace)
      const path = frame?.abs_path ?? frame?.filename
      return path ? [[String(row.id), { path, function: frame?.function ?? null }]] : []
    }),
  )
}

/**
 * Open errors seen in the last two weeks in projects linked to this repository, with where in
 * the code they were thrown. A review matches them against the files it changes.
 */
export const getRepositoryIssues = async (slug: string): Promise<RepositoryIssue[]> => {
  const issues = await db
    .select({
      id: issueTable.id,
      title: columnWithoutCredentials(issueTable.title),
      culprit: issueTable.culprit,
      eventCount: issueTable.eventCount,
      userCount: issueTable.userCount,
      lastSeen: issueTable.lastSeen,
      regressedAt: issueTable.regressedAt,
    })
    .from(issueTable)
    .innerJoin(projectTable, eq(projectTable.id, issueTable.projectId))
    .where(
      and(
        eq(sql`lower(${projectTable.repository})`, slug.toLowerCase()),
        eq(issueTable.status, 'unresolved'),
        isNotNull(issueTable.culprit),
        gt(issueTable.lastSeen, new Date(Date.now() - WINDOW_MS)),
      ),
    )
    .orderBy(desc(issueTable.eventCount))
    .limit(LIMIT)
  const raisedIn = await raisedInOf(issues.map(({ id }) => id))
  return issues.map((issue) => ({
    ...issue,
    culprit: issue.culprit ?? '',
    raisedIn: raisedIn.get(issue.id) ?? null,
  }))
}
