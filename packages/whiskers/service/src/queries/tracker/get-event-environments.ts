import { TEST_EVENT_FINGERPRINT, TEST_EVENT_TAG } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { inList } from '../shared/sql'
import { ENVIRONMENT_LIMIT } from './constants'
import type { EventEnvironments } from './types'

/**
 * Every environment the projects' events name, whether or not they carry a release. Steps from one
 * name to the next on the index: a `distinct` would read the whole table for three words, and so
 * would an `=` where `between` asks whether an app names `test` too. A project's walk ends on a row
 * without a name; one the limit cut short has none, and is not answered for alone.
 */
export const getEventEnvironments = async (projectIds?: string[]): Promise<EventEnvironments> => {
  if (projectIds?.length === 0) return { environments: [], projects: [] }
  const inScope = projectIds ? sql`where p.id in (${inList(projectIds)})` : sql``
  const rows = (await db.execute(sql`
    with recursive seen as (
      select p.id as project_id,
        (select min(e.environment) from event e where e.project_id = p.id) as environment
      from project p ${inScope}
      union all
      select seen.project_id,
        (select min(e.environment) from event e
         where e.project_id = seen.project_id and e.environment > seen.environment)
      from seen where seen.environment is not null
    )
    select project_id as "projectId", environment,
      environment is null and exists (
        select 1 from event e where e.project_id = named.project_id and e.environment is null
      ) as "hasUnnamed",
      environment is not distinct from ${TEST_EVENT_TAG} and (
        select min(e.environment) from event e
        where e.project_id = named.project_id
          and e.environment between named.environment and named.environment
          and e.issue_id is distinct from (
            select i.id from issue i
            where i.project_id = named.project_id and i.fingerprint = ${TEST_EVENT_FINGERPRINT}
          )
      ) is null as "isOnlyTested"
    from (select project_id, environment from seen limit ${ENVIRONMENT_LIMIT}) named
    order by environment`)) as {
    projectId: string
    environment: string | null
    hasUnnamed: boolean
    isOnlyTested: boolean
  }[]

  const namesOf = (of: typeof rows) => of.flatMap(({ environment }) => environment ?? [])
  const walks = Map.groupBy(rows, ({ projectId }) => projectId)
  return {
    environments: [...new Set(namesOf(rows))],
    projects: rows
      .filter(({ environment }) => environment === null)
      .map(({ projectId, hasUnnamed }) => {
        const named = walks.get(projectId) ?? []
        return {
          projectId,
          environments: namesOf(named),
          appEnvironments: namesOf(named.filter(({ isOnlyTested }) => !isOnlyTested)),
          hasUnnamed,
        }
      }),
  }
}
