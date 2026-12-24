import {
  organization,
  organizationMember,
  type SavedQueryCreate,
  type SavedQueryUpdate,
  savedQuery,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, getTableColumns, or, sql } from 'drizzle-orm'
import { isInstallationMember } from '../queries/github'
import type { SavedQueryOutcome, SavedQueryRecord } from './types'

const { userId: _owner, ...COLUMNS } = getTableColumns(savedQuery)

const isOwn = (userId: string, id: string) =>
  and(eq(savedQuery.id, id), eq(savedQuery.userId, userId))

/** Their own views, then what the installations they belong to share, newest first in each. */
export const getSavedQueries = async (userId: string): Promise<SavedQueryRecord[]> => {
  const isMine = sql<boolean>`${savedQuery.userId} = ${userId}`
  return await db
    .select({
      ...COLUMNS,
      isMine,
      ownerName: user.name,
      organization: organization.login,
    })
    .from(savedQuery)
    .innerJoin(user, eq(user.id, savedQuery.userId))
    .leftJoin(organization, eq(organization.installationId, savedQuery.installationId))
    .leftJoin(
      organizationMember,
      and(
        eq(organizationMember.installationId, savedQuery.installationId),
        eq(organizationMember.userId, userId),
      ),
    )
    .where(
      or(
        eq(savedQuery.userId, userId),
        and(savedQuery.isShared, eq(organizationMember.userId, userId)),
      ),
    )
    .orderBy(desc(isMine), desc(savedQuery.createdAt), desc(savedQuery.id))
}

/** `null` when it would be shared with an installation its owner does not belong to. */
export const createSavedQuery = async (userId: string, input: SavedQueryCreate) => {
  if (input.installationId && !(await isInstallationMember(userId, input.installationId))) {
    return null
  }
  const [row] = await db
    .insert(savedQuery)
    .values({ ...input, userId })
    .returning({ id: savedQuery.id })
  return row ?? null
}

/**
 * Its name, who can open it, or what it filters. Whoever does not own it is told it is not there,
 * and an owner who left the team can only take it away from there: the team still opens it.
 */
export const updateSavedQuery = async (
  userId: string,
  id: string,
  patch: SavedQueryUpdate,
): Promise<SavedQueryOutcome> => {
  const [current] = await db
    .select({ isShared: savedQuery.isShared, installationId: savedQuery.installationId })
    .from(savedQuery)
    .where(isOwn(userId, id))
  if (!current) return 'missing'
  const next = { ...current, ...patch }
  // Without its installation's row a view stays marked as shared; its owner can still rename it.
  const isAboutSharing = patch.isShared !== undefined || patch.installationId !== undefined
  if (isAboutSharing && next.isShared && !next.installationId) return 'no-team'
  const team = patch.installationId ?? (next.isShared ? next.installationId : null)
  if (team && !(await isInstallationMember(userId, team))) return 'not-a-member'
  // A new filter replaces what an older view kept in columns.
  const replaced = patch.params ? { tab: 0, query: null, service: null } : {}
  const rows = await db
    .update(savedQuery)
    .set({ ...patch, ...replaced })
    .where(isOwn(userId, id))
    .returning({ id: savedQuery.id })
  return rows.length > 0 ? 'done' : 'missing'
}

export const deleteSavedQuery = async (userId: string, id: string): Promise<boolean> => {
  const rows = await db.delete(savedQuery).where(isOwn(userId, id)).returning({ id: savedQuery.id })
  return rows.length > 0
}
