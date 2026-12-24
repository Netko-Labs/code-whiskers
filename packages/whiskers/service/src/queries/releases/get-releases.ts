import { projectTable, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, desc, eq, ilike, inArray, or, type SQL, sql } from 'drizzle-orm'
import { containsPattern } from '../telemetry/utils'
import { FIRST_RELEASE } from '../tracker/issue-row'
import { encodeCursor } from '../tracker/utils'
import { REGRESSED_RELEASE } from './constants'
import { releaseCurrentsOf } from './release-currents'
import { inList } from './release-reads'
import { releaseSummariesOf } from './release-summaries'
import type { ReleaseFilter, ReleasePage } from './types'
import { cursorOf } from './utils'

const NONE: ReleasePage = { releases: [], nextCursor: null, total: 0, environments: [] }

// Raw SQL on purpose: drizzle leaves a correlated subquery's columns unqualified.
const hasReached = (environments: string[]): SQL => sql`(
  exists (
    select 1 from deploy d
    where d.release_id = "release"."id" and d.environment in (${inList(environments)})
  ) or exists (
    select 1 from event e where e.project_id = "release"."project_id"
      and e.release = "release"."version" and e.environment in (${inList(environments)})
  )
)`

/** What `releaseRing` in the console draws as open or broken. */
const HAS_OPEN_ISSUES = sql`("release"."project_id", "release"."version") in (
  select issue.project_id, ${FIRST_RELEASE} from issue where issue.status = 'unresolved'
  union all
  select issue.project_id, ${REGRESSED_RELEASE} from issue
  where issue.status = 'unresolved' and issue.regressed_at is not null
)`

const listOf = (value: string | undefined): string[] =>
  (value ?? '').split(',').flatMap((entry) => entry.trim() || [])

function filtersOf({ projectIds, query }: ReleaseFilter): (SQL | undefined)[] {
  const text = query.q?.trim()
  const pattern = text ? containsPattern(text) : null
  const environments = listOf(query.environment)
  return [
    projectIds && inArray(releaseTable.projectId, projectIds),
    pattern
      ? or(ilike(releaseTable.version, pattern), ilike(releaseTable.commitSha, pattern))
      : undefined,
    environments.length > 0 ? hasReached(environments) : undefined,
    query.open === 'true' ? HAS_OPEN_ISSUES : undefined,
  ]
}

/** One page of releases, newest first. `null` means the cursor was not ours. */
export const getReleases = async (filter: ReleaseFilter): Promise<ReleasePage | null> => {
  const { projectIds, query } = filter
  if (projectIds?.length === 0) return NONE
  const cursor = cursorOf(query.cursor, 'date')
  if (cursor === null) return null

  const filters = filtersOf(filter)
  const after = cursor
    ? sql`(${releaseTable.firstSeen}, ${releaseTable.id}) < (${cursor.value}::timestamp, ${cursor.id}::uuid)`
    : undefined
  const [rows, [total], currents] = await Promise.all([
    db
      .select({ release: releaseTable, projectRepository: projectTable.repository })
      .from(releaseTable)
      .innerJoin(projectTable, eq(projectTable.id, releaseTable.projectId))
      .where(and(...filters, after))
      .orderBy(desc(releaseTable.firstSeen), desc(releaseTable.id))
      .limit(query.limit + 1),
    db
      .select({ value: count() })
      .from(releaseTable)
      .where(and(...filters)),
    releaseCurrentsOf(projectIds),
  ])

  const page = rows.slice(0, query.limit)
  const last = page.at(-1)?.release
  return {
    releases: await releaseSummariesOf(page, currents),
    nextCursor:
      rows.length > query.limit && last
        ? encodeCursor(last.firstSeen.toISOString(), last.id)
        : null,
    total: total?.value ?? 0,
    environments: currents.names,
  }
}
