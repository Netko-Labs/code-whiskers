import { db } from '@code-whiskers/whiskers-repository'
import { type SQL, sql } from 'drizzle-orm'
import { pairKey } from '../../releases'
import { asDate } from '../insights/utils'
import { TREND_DAYS } from '../tracker/constants'
import { FIRST_RELEASE } from '../tracker/issue-row'
import { denseSeries, trendStartOf } from '../tracker/utils'
import { REGRESSED_RELEASE } from './constants'
import type {
  DeploySummary,
  IssueTotals,
  NewIssueCount,
  ReleaseEventStats,
  ReleaseKey,
  Row,
} from './types'

/** `(project_id, release) in (…)` over `alias`; keys are bound, never spliced. */
function inKeys(alias: string, keys: ReleaseKey[]): SQL {
  return sql`(${sql.raw(`${alias}.project_id`)}, ${sql.raw(`${alias}.release`)}) in (${sql.join(
    keys.map((key) => sql`(${key.projectId}, ${key.version})`),
    sql`, `,
  )})`
}

export const inList = (values: string[]): SQL =>
  sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  )

export async function eventStatsOf(keys: ReleaseKey[]): Promise<Map<string, ReleaseEventStats>> {
  if (keys.length === 0) return new Map()
  const rows = (await db.execute(sql`
    select e.project_id, e.release, count(*)::int as events,
      count(distinct e.issue_id)::int as issues, count(distinct e.user_key)::int as users,
      string_agg(distinct e.environment, chr(31)) as environments,
      mode() within group (order by e.environment) as environment
    from event e where ${inKeys('e', keys)}
    group by e.project_id, e.release`)) as Row[]
  return new Map(
    rows.map((row) => [
      pairKey(String(row.project_id), String(row.release)),
      {
        events: Number(row.events),
        issues: Number(row.issues),
        users: Number(row.users),
        // Joined on the unit separator: driver array decoding is not something to lean on.
        environments: row.environments ? String(row.environments).split('\u001f') : [],
        environment: row.environment ? String(row.environment) : null,
      },
    ]),
  )
}

/** Daily events over the trend window per release, oldest first. */
export async function trendsOf(keys: ReleaseKey[], now: Date): Promise<Map<string, number[]>> {
  if (keys.length === 0) return new Map()
  const start = trendStartOf(now).toISOString()
  const rows = (await db.execute(sql`
    select e.project_id, e.release, (date_trunc('day', e.received_at)::date - ${start}::date) as bucket,
      count(*)::int as n
    from event e where e.received_at >= ${start}::timestamp and ${inKeys('e', keys)}
    group by 1, 2, 3`)) as Row[]
  const grouped = new Map<string, { bucket: number; count: number }[]>()
  for (const row of rows) {
    const key = pairKey(String(row.project_id), String(row.release))
    grouped.set(key, [
      ...(grouped.get(key) ?? []),
      { bucket: Number(row.bucket), count: Number(row.n) },
    ])
  }
  return new Map(
    keys.map((key) => {
      const id = pairKey(key.projectId, key.version)
      return [id, denseSeries(TREND_DAYS, grouped.get(id) ?? [])]
    }),
  )
}

/** Issues counted in the release of their first event that carried one, as issue rows do. */
export async function newIssueCountsOf(
  projectIds: string[],
  versions: string[],
): Promise<Map<string, NewIssueCount>> {
  if (projectIds.length === 0 || versions.length === 0) return new Map()
  const rows = (await db.execute(sql`
    select project_id, release, count(*)::int as total,
      (count(*) filter (where status = 'unresolved'))::int as open,
      (count(*) filter (where level in ('error', 'fatal')))::int as errors,
      (count(*) filter (where status = 'unresolved' and level in ('error', 'fatal')))::int
        as open_errors
    from (
      select project_id, level, status, ${FIRST_RELEASE} as release from issue
      where project_id in (${inList(projectIds)})
    ) introduced
    where release in (${inList(versions)})
    group by project_id, release`)) as Row[]
  return new Map(
    rows.map((row) => [
      pairKey(String(row.project_id), String(row.release)),
      {
        total: Number(row.total),
        open: Number(row.open),
        errors: Number(row.errors),
        openErrors: Number(row.open_errors),
      },
    ]),
  )
}

/** Issues counted in the release whose event reopened them. */
export async function regressionCountsOf(
  projectIds: string[],
  versions: string[],
): Promise<Map<string, IssueTotals>> {
  if (projectIds.length === 0 || versions.length === 0) return new Map()
  const rows = (await db.execute(sql`
    select project_id, release, count(*)::int as total,
      (count(*) filter (where status = 'unresolved'))::int as open
    from (
      select project_id, status, ${REGRESSED_RELEASE} as release from issue
      where regressed_at is not null and project_id in (${inList(projectIds)})
    ) reopened
    where release in (${inList(versions)})
    group by project_id, release`)) as Row[]
  return new Map(
    rows.map((row) => [
      pairKey(String(row.project_id), String(row.release)),
      { total: Number(row.total), open: Number(row.open) },
    ]),
  )
}

function toDeploy(row: Row): DeploySummary {
  return {
    id: String(row.id),
    releaseId: String(row.release_id),
    environment: String(row.environment),
    deployedAt: asDate(row.deployed_at),
    url: row.url ? String(row.url) : null,
    name: row.name ? String(row.name) : null,
  }
}

/** The newest deploy of each release in each environment it was deployed to, newest first. */
export async function newestDeploysOf(releaseIds: string[]): Promise<DeploySummary[]> {
  if (releaseIds.length === 0) return []
  const rows = (await db.execute(sql`
    select distinct on (release_id, environment)
      id, release_id, environment, deployed_at, url, name
    from deploy where release_id in (${inList(releaseIds)})
    order by release_id, environment, deployed_at desc, id desc`)) as Row[]
  return rows.map(toDeploy).sort((a, b) => b.deployedAt.getTime() - a.deployedAt.getTime())
}

export async function commitCountsOf(releaseIds: string[]): Promise<Map<string, number>> {
  if (releaseIds.length === 0) return new Map()
  const rows = (await db.execute(sql`
    select release_id, count(*)::int as n from release_commit
    where release_id in (${inList(releaseIds)}) group by release_id`)) as Row[]
  return new Map(rows.map((row) => [String(row.release_id), Number(row.n)]))
}
