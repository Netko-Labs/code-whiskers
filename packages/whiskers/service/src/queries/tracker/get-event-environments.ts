import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { ENVIRONMENT_LIMIT } from './constants'

/**
 * Every environment the projects' events name, whether or not they carry a release. Steps from one
 * name to the next on the index: a `distinct` would read the whole table for three words.
 */
export const getEventEnvironments = async (projectIds?: string[]): Promise<string[]> => {
  if (projectIds?.length === 0) return []
  const inScope = projectIds
    ? sql`where p.id in (${sql.join(
        projectIds.map((id) => sql`${id}`),
        sql`, `,
      )})`
    : sql``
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
    select distinct environment from (select environment from seen limit ${ENVIRONMENT_LIMIT}) named
    where environment is not null order by environment`)) as { environment: string }[]
  return rows.map((row) => row.environment)
}
