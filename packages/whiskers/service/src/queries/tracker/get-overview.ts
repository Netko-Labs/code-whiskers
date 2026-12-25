import {
  deployTable,
  eventTable,
  issueTable,
  releaseTable,
  TEST_EVENT_FINGERPRINT,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, gte, inArray, type SQL, sql } from 'drizzle-orm'
import { DAY_MS, OVERVIEW_DEPLOYS } from './constants'
import type {
  Overview,
  OverviewCount,
  OverviewDeploy,
  OverviewScope,
  OverviewWindow,
} from './types'
import { denseSeries, overviewWindowOf } from './utils'

/** Out of resolved or out of the archive, whichever was later. */
const CAME_BACK = 'greatest(issue.regressed_at, issue.unarchived_at)'

type Row = Record<string, unknown>
type BucketRow = { bucket: number; count: number }

// Times go in as ISO strings: `timestamp` columns hold UTC, a raw Date param binds local time.
function bucketOf(column: string, window: OverviewWindow): SQL {
  return sql`floor(extract(epoch from (${sql.raw(column)} - ${window.start.toISOString()}::timestamp)) / ${window.stepMs / 1000})::int`
}

function sinceOf(column: string, window: OverviewWindow): SQL {
  return sql`${sql.raw(column)} >= ${window.start.toISOString()}::timestamp`
}

function inProjects(projectIds: string[] | undefined, column = 'project_id'): SQL {
  if (!projectIds) return sql``
  return sql`and ${sql.raw(column)} in (${sql.join(
    projectIds.map((id) => sql`${id}`),
    sql`, `,
  )})`
}

/** A test event proves that events arrive; counted, it would be a problem nobody has. */
const IS_REAL = sql`issue.fingerprint <> ${TEST_EVENT_FINGERPRINT}`

/** A project scope with no repository has no reviews; no scope at all reads every review. */
function inRepository(scope: OverviewScope): SQL | null {
  if (scope.repository) return sql`and lower(owner || '/' || repo) = lower(${scope.repository})`
  if (scope.owner) return sql`and lower(owner) = lower(${scope.owner})`
  return scope.projectIds ? null : sql``
}

function rowsOf(result: unknown, key = 'n'): BucketRow[] {
  return (result as Row[]).map((row) => ({ bucket: Number(row.bucket), count: Number(row[key]) }))
}

async function issuesBy(column: string, scope: OverviewScope, window: OverviewWindow) {
  return rowsOf(
    await db.execute(sql`
      select ${bucketOf(column, window)} as bucket, count(*)::int as n from issue
      where ${sinceOf(column, window)} and ${IS_REAL} ${inProjects(scope.projectIds)}
      group by 1`),
  )
}

/** `fresh` events belong to an open issue that first showed up, or came back, in their own bucket. */
async function eventRows(scope: OverviewScope, window: OverviewWindow): Promise<Row[]> {
  const received = bucketOf('event.received_at', window)
  return (await db.execute(sql`
    select ${received} as bucket, count(*)::int as n,
      (count(*) filter (where issue.status = 'unresolved' and ${received} in (
        ${bucketOf('issue.first_seen', window)}, ${bucketOf(CAME_BACK, window)}
      )))::int as fresh
    from event join issue on issue.id = event.issue_id
    where ${sinceOf('event.received_at', window)} and ${IS_REAL}
      ${inProjects(scope.projectIds, 'event.project_id')}
    group by 1`)) as Row[]
}

/**
 * A review happens when it finishes; one a newer push overtook never did. The day of slack keeps the
 * index on `created_at` in use.
 */
async function reviewRows(scope: OverviewScope, window: OverviewWindow): Promise<Row[]> {
  const repository = inRepository(scope)
  if (!repository) return []
  const since = { ...window, start: new Date(window.start.getTime() - DAY_MS) }
  const finished = 'coalesce(completed_at, created_at)'
  return (await db.execute(sql`
    select ${bucketOf(finished, window)} as bucket, count(*)::int as n,
      (count(*) filter (where verdict = 'request_changes'))::int as blocking,
      (count(*) filter (where status = 'failed'))::int as failed
    from review
    where ${sinceOf('created_at', since)} and ${sinceOf(finished, window)}
      and status <> 'superseded' ${repository}
    group by 1`)) as Row[]
}

async function deployRows(scope: OverviewScope, window: OverviewWindow) {
  return rowsOf(
    await db.execute(sql`
      select ${bucketOf('deployed_at', window)} as bucket, count(*)::int as n
      from deploy join release on release.id = deploy.release_id
      where ${sinceOf('deployed_at', window)} ${inProjects(scope.projectIds)}
      group by 1`),
  )
}

function deploysIn(scope: OverviewScope, window: OverviewWindow): Promise<OverviewDeploy[]> {
  return db
    .select({
      id: deployTable.id,
      projectId: releaseTable.projectId,
      version: releaseTable.version,
      environment: deployTable.environment,
      deployedAt: deployTable.deployedAt,
    })
    .from(deployTable)
    .innerJoin(releaseTable, eq(releaseTable.id, deployTable.releaseId))
    .where(
      and(
        gte(deployTable.deployedAt, window.start),
        scope.projectIds && inArray(releaseTable.projectId, scope.projectIds),
      ),
    )
    .orderBy(desc(deployTable.deployedAt))
    .limit(OVERVIEW_DEPLOYS)
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/** The dashboard's numbers over one range, bucketed for its charts, read in one round of queries. */
export const getOverview = async (scope: OverviewScope, now = new Date()): Promise<Overview> => {
  const window = overviewWindowOf(scope.range, now, scope.offset)
  const [events, newIssues, regressions, reviews, deployCounts, deploys, unresolved, all] =
    await Promise.all([
      eventRows(scope, window),
      issuesBy('first_seen', scope, window),
      issuesBy(CAME_BACK, scope, window),
      reviewRows(scope, window),
      deployRows(scope, window),
      deploysIn(scope, window),
      db.execute(sql`
        select count(*)::int as n from issue
        where status = 'unresolved' and ${IS_REAL} ${inProjects(scope.projectIds)}`),
      Promise.all([db.$count(eventTable), db.$count(issueTable)]),
    ])

  const dense = (rows: BucketRow[]) => denseSeries(window.length, rows)
  const columns: Record<OverviewCount, number[]> = {
    events: dense(rowsOf(events)),
    newEvents: dense(rowsOf(events, 'fresh')),
    newIssues: dense(newIssues),
    regressions: dense(regressions),
    deployCount: dense(deployCounts),
    reviews: dense(rowsOf(reviews)),
    blockingReviews: dense(rowsOf(reviews, 'blocking')),
    failedReviews: dense(rowsOf(reviews, 'failed')),
  }
  const countsOf = (read: (series: number[]) => number): Record<OverviewCount, number> => ({
    events: read(columns.events),
    newEvents: read(columns.newEvents),
    newIssues: read(columns.newIssues),
    regressions: read(columns.regressions),
    deployCount: read(columns.deployCount),
    reviews: read(columns.reviews),
    blockingReviews: read(columns.blockingReviews),
    failedReviews: read(columns.failedReviews),
  })

  return {
    summary: { events: all[0], issues: all[1] },
    range: scope.range,
    stepMs: window.stepMs,
    series: Array.from({ length: window.length }, (_, index) => ({
      bucket: new Date(window.start.getTime() + index * window.stepMs),
      ...countsOf((series) => series[index] ?? 0),
    })),
    deploys,
    totals: { ...countsOf(sum), unresolved: Number((unresolved as Row[])[0]?.n ?? 0) },
  }
}
