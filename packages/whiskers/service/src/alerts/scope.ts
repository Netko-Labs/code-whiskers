import { eventTable, issueTable, projectTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, exists, inArray, isNull, lte, or, type SQL, sql } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import type { AlertCondition } from './types'
import { hasEventFilter, levelsAtLeast } from './utils'

/** GitHub's ids are those of the link: it still leads to them when its name is one from before. */
const hasIds = eq(projectTable.repositoryKnownAs, projectTable.repository)

/**
 * The named projects, or else every project the installation owns: linked to one of its
 * repositories, or linked to none (an unlinked project is instance-wide).
 */
export function projectScope(condition: AlertCondition, column: AnyPgColumn): SQL {
  const { projectIds, owner, ownerId } = condition
  if (projectIds.length > 0) return inArray(column, projectIds)
  const owned = db
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(
      or(
        isNull(projectTable.repository),
        eq(sql`lower(split_part(${projectTable.repository}, '/', 1))`, owner),
        ownerId ? and(hasIds, eq(projectTable.repositoryOwnerId, ownerId)) : undefined,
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

/**
 * Reviews belong to the installation's account, also under a login it no longer has; a project
 * filter narrows to its repositories.
 */
export function reviewFilters(condition: AlertCondition): (SQL | undefined)[] {
  const { projectIds, owner, installationId } = condition
  const isOfAccount = or(
    eq(sql`lower(${reviewTable.owner})`, owner),
    installationId ? eq(reviewTable.installationId, installationId) : undefined,
  )
  if (projectIds.length === 0) return [isOfAccount]
  const slug = sql`lower(${reviewTable.owner} || '/' || ${reviewTable.repo})`
  const linked = db
    .select({ one: sql`1` })
    .from(projectTable)
    .where(
      and(
        inArray(projectTable.id, projectIds),
        or(
          eq(sql`lower(${projectTable.repository})`, slug),
          and(hasIds, eq(projectTable.repositoryId, reviewTable.repositoryId)),
        ),
      ),
    )
  return [isOfAccount, exists(linked)]
}
