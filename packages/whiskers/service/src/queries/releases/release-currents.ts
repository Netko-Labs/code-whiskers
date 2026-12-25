import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { pairKey } from '../../releases'
import { inList, type Row } from '../shared/sql'
import type { CurrentRelease, ReleaseCurrents } from './types'

function toCurrent(row: Row): CurrentRelease {
  return {
    projectId: String(row.project_id),
    environment: String(row.environment),
    releaseId: String(row.release_id),
    deployId: row.deploy_id ? String(row.deploy_id) : null,
  }
}

/**
 * The newest release whose events came from each environment. It steps from one environment of a
 * release to the next through the index: a `distinct` over the events would read every one of them.
 */
async function seenCurrentsOf(projectIds?: string[]): Promise<CurrentRelease[]> {
  const inScope = projectIds ? sql`where r.project_id in (${inList(projectIds)})` : sql``
  const rows = (await db.execute(sql`
    select distinct on (r.project_id, seen.environment)
      r.project_id, seen.environment, r.id as release_id
    from release r cross join lateral (
      with recursive step as (
        select min(e.environment) as environment from event e
        where e.project_id = r.project_id and e.release = r.version
        union all
        select (
          select min(e.environment) from event e
          where e.project_id = r.project_id and e.release = r.version
            and e.environment > step.environment
        ) from step where step.environment is not null
      )
      select environment from step where environment is not null
    ) seen ${inScope}
    order by r.project_id, seen.environment, r.first_seen desc, r.id desc`)) as Row[]
  return rows.map(toCurrent)
}

/** The newest deploy per project and environment. */
async function deployedCurrentsOf(projectIds?: string[]): Promise<CurrentRelease[]> {
  const inScope = projectIds ? sql`where r.project_id in (${inList(projectIds)})` : sql``
  const rows = (await db.execute(sql`
    select distinct on (r.project_id, d.environment)
      r.project_id, d.environment, d.release_id, d.id as deploy_id
    from deploy d join release r on r.id = d.release_id ${inScope}
    order by r.project_id, d.environment, d.deployed_at desc, d.id desc`)) as Row[]
  return rows.map(toCurrent)
}

/**
 * What each environment of the scope runs now: its newest deploy when it has any, else the newest
 * release whose events came from it. Read over the whole scope, never over one page of releases:
 * an older page would call the first release it holds the live one.
 */
export async function releaseCurrentsOf(projectIds?: string[]): Promise<ReleaseCurrents> {
  if (projectIds?.length === 0) return { byEnvironment: new Map(), names: [] }
  const [seen, deployed] = await Promise.all([
    seenCurrentsOf(projectIds),
    deployedCurrentsOf(projectIds),
  ])
  const currents = [...seen, ...deployed]
  return {
    byEnvironment: new Map(
      currents.map((current) => [pairKey(current.projectId, current.environment), current]),
    ),
    names: [...new Set(currents.map((current) => current.environment))].sort((a, b) =>
      a.localeCompare(b),
    ),
  }
}
