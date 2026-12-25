import {
  organizationMember,
  repository,
  TRIAGE_STATUSES,
  triageState,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, gt, inArray, isNotNull, like, or, type SQL, sql } from 'drizzle-orm'
import { hasInstanceAccess } from '../github'
import { PROJECT_SCOPE_PREFIX } from './authorize-triage-scope'
import { TRIAGE_READ_LIMIT } from './constants'
import type { TriageRecord } from './types'

const COLUMNS = {
  scope: triageState.scope,
  itemKind: triageState.itemKind,
  itemRef: triageState.itemRef,
  status: triageState.status,
  assigneeUserId: triageState.assigneeUserId,
  snoozedUntil: triageState.snoozedUntil,
  resolveMode: triageState.resolveMode,
  archiveMode: triageState.archiveMode,
  archiveValue: triageState.archiveValue,
  note: triageState.note,
  updatedAt: triageState.updatedAt,
  decidedByUserId: triageState.updatedBy,
  decidedByName: user.name,
}

/**
 * Until 5 October 2026 the console also stored `approved` and `tracked`. Whoever did was done with
 * the item, which is stored as `archived` since.
 */
const readable = (record: TriageRecord): TriageRecord =>
  TRIAGE_STATUSES.some((status) => status === record.status)
    ? record
    : { ...record, status: 'archived' }

/** Still somebody's, or put off until a date to come: Assigned and Snoozed find it at any age. */
export const isHeld = (now: Date): SQL | undefined =>
  or(
    and(isNotNull(triageState.assigneeUserId), inArray(triageState.status, ['open', 'snoozed'])),
    gt(triageState.snoozedUntil, now),
    eq(triageState.archiveMode, 'until'),
  )

const newestOnRepositories = (userId: string, where?: SQL) =>
  db
    .select(COLUMNS)
    .from(triageState)
    .leftJoin(user, eq(user.id, triageState.updatedBy))
    .innerJoin(
      repository,
      eq(triageState.scope, sql`${repository.owner} || '/' || ${repository.name}`),
    )
    .innerJoin(
      organizationMember,
      and(
        eq(organizationMember.installationId, repository.installationId),
        eq(organizationMember.userId, userId),
      ),
    )
    .where(where)
    .orderBy(desc(triageState.updatedAt))
    .limit(TRIAGE_READ_LIMIT)

const newestOnProjects = (where?: SQL) =>
  db
    .select(COLUMNS)
    .from(triageState)
    .leftJoin(user, eq(user.id, triageState.updatedBy))
    .where(and(like(triageState.scope, `${PROJECT_SCOPE_PREFIX}%`), where))
    .orderBy(desc(triageState.updatedAt))
    .limit(TRIAGE_READ_LIMIT)

/**
 * Every decision on a repository the user can see, plus every project decision. The newest and what
 * is held have a limit each: a year of assigned pull requests must not push out today's decisions.
 */
export const getTriageForUser = async (userId: string): Promise<TriageRecord[]> => {
  const canSeeProjects = await hasInstanceAccess(userId)
  const held = isHeld(new Date())
  const [onRepositories, onProjects] = await Promise.all([
    newestOnRepositories(userId).union(newestOnRepositories(userId, held)),
    canSeeProjects ? newestOnProjects().union(newestOnProjects(held)) : [],
  ])
  return [...onRepositories, ...onProjects].map(readable)
}
