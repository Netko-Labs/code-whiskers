import { eventTable, issueTable, projectTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, exists, inArray, isNull, lte, or, type SQL, sql } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import type { AlertCondition } from './types'
import { hasEventFilter, levelsAtLeast } from './utils'

/**
 * The named projects, or else every project the installation owns: linked to one of its
 * repositories, or linked to none (an unlinked project is instance-wide).
 */
export function projectScope(condition: AlertCondition, column: AnyPgColumn): SQL {
  if (condition.projectIds.length > 0) return inArray(column, condition.projectIds)
  const owned = db
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(
      or(
        isNull(projectTable.repository),
        eq(sql`lower(split_part(${projectTable.repository}, '/', 1))`, condition.owner),
      ),
    )
  return inArray(column, owned)
}

/** What a rule asks of an event itself; whose project it is can be asked of its issue. */
export function eventDetails(condition: AlertCondition): SQL[] {
  const levels = levelsAtLeast(condition.minLevel)
  return [
    ...(condition.environment ? [eq(eventTable.environment, condition.environment)] : []),
    ...(condition.release ? [eq(eventTable.release, condition.release)] : []),
    ...(levels ? [inArray(eventTable.level, levels)] : []),
  ]
}

export const eventFilters = (condition: AlertCondition): SQL[] => [
  projectScope(condition, eventTable.projectId),
  ...eventDetails(condition),
]

/**
 * A regression matches by the event that caused it, which ingest stored in the minute before it
 * stamped `regressed_at`.
 */
export function reopenedBy(condition: AlertCondition): SQL[] {
  const scope = projectScope(condition, issueTable.projectId)
  if (!hasEventFilter(condition)) return [scope]
  return [
    scope,
    exists(
      db
        .select({ one: sql`1` })
        .from(eventTable)
        .where(
          and(
            eq(eventTable.issueId, issueTable.id),
            sql`${eventTable.receivedAt} > ${issueTable.regressedAt} - interval '1 minute'`,
            lte(eventTable.receivedAt, issueTable.regressedAt),
            ...eventFilters(condition),
          ),
        ),
    ),
  ]
}

/** Reviews belong to the installation's account; a project filter narrows to its repositories. */
export function reviewFilters(condition: AlertCondition): SQL[] {
  const owner = eq(sql`lower(${reviewTable.owner})`, condition.owner)
  if (condition.projectIds.length === 0) return [owner]
  const repositories = db
    .select({ slug: sql`lower(${projectTable.repository})` })
    .from(projectTable)
    .where(inArray(projectTable.id, condition.projectIds))
  return [
    owner,
    inArray(sql`lower(${reviewTable.owner} || '/' || ${reviewTable.repo})`, repositories),
  ]
}
