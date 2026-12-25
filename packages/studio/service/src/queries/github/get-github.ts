import { organization, organizationMember, repository, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, exists, getTableColumns, inArray, notExists, or, sql } from 'drizzle-orm'
import { parseRepositoryScope, type RepositoryScope } from '../../shared'
import { isApprovedInstallation } from '../installation'
import { isRepositoryNamed } from './repository-named'
import type { Organization, Repository, RepositoryReviewSettings } from './types'

/** Only the installations this user is a member of — never the whole table. */
export const getOrganizationsForUser = async (userId: string): Promise<Organization[]> => {
  return await db
    .select(getTableColumns(organization))
    .from(organization)
    .innerJoin(
      organizationMember,
      eq(organizationMember.installationId, organization.installationId),
    )
    .where(eq(organizationMember.userId, userId))
    .orderBy(organization.login)
}

export const getRepositoriesForUser = async (userId: string): Promise<Repository[]> => {
  const installations = await db
    .select({ installationId: organizationMember.installationId })
    .from(organizationMember)
    .where(eq(organizationMember.userId, userId))
  if (installations.length === 0) return []

  return await db
    .select()
    .from(repository)
    .where(
      inArray(
        repository.installationId,
        installations.map((i) => i.installationId),
      ),
    )
    .orderBy(desc(repository.pushedAt))
}

export const getRepositoryForUser = async (
  userId: string,
  scope: RepositoryScope,
): Promise<Repository | null> => {
  const [row] = await db
    .select({ repository })
    .from(repository)
    .innerJoin(organizationMember, eq(organizationMember.installationId, repository.installationId))
    .where(and(eq(organizationMember.userId, userId), isRepositoryNamed(scope)))
    .limit(1)
  return row?.repository ?? null
}

export const isInstallationMember = async (
  userId: string,
  installationId: number,
): Promise<boolean> => {
  const [row] = await db
    .select({ userId: organizationMember.userId })
    .from(organizationMember)
    .where(
      and(
        eq(organizationMember.userId, userId),
        eq(organizationMember.installationId, installationId),
        isApprovedInstallation(organizationMember.installationId),
      ),
    )
    .limit(1)
  return !!row
}

/**
 * What studio calls a repository now. Whiskers hears of a rename before the next sync here, or long
 * after it, so its name for one may be another; the id is not.
 */
export const getRepositorySlug = async (slug: string, id: number | undefined): Promise<string> => {
  if (!id) return slug
  const [row] = await db
    .select({ owner: repository.owner, name: repository.name })
    .from(repository)
    .where(eq(repository.id, id))
    .limit(1)
  return row ? `${row.owner}/${row.name}` : slug
}

/**
 * How whiskers should treat this repository; null when studio has never synced it. One whose
 * installation lost its approval reads as paused.
 */
export const getRepositoryWatch = async (
  slug: string,
): Promise<RepositoryReviewSettings | null> => {
  const scope = parseRepositoryScope(slug)
  if (!scope) return null
  const [row] = await db
    .select({
      isWatched: sql<boolean>`${repository.isWatched} AND ${isApprovedInstallation(repository.installationId)}`,
      isDocsOnlySkipped: repository.isDocsOnlySkipped,
      docsPaths: repository.docsPaths,
      unreviewedPaths: repository.unreviewedPaths,
    })
    .from(repository)
    .where(isRepositoryNamed(scope))
    .limit(1)
  return row ?? null
}

/**
 * Anyone with a GitHub account can sign in, and anyone can install a public App, so neither is
 * access. A user reads the worker's data once they belong to an installation a member approved —
 * except on a fresh instance with none connected, where the first operator has to get in to do it.
 * One statement: between two, the account they connect could land and shut them out.
 */
export const whoHasInstanceAccess = async (userIds: string[]): Promise<Set<string>> => {
  const memberships = db
    .select({ userId: organizationMember.userId })
    .from(organizationMember)
    .where(
      and(
        eq(organizationMember.userId, user.id),
        isApprovedInstallation(organizationMember.installationId),
      ),
    )
  const connected = db.select({ id: organization.installationId }).from(organization)
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(inArray(user.id, [...new Set(userIds)]), or(exists(memberships), notExists(connected))),
    )
  return new Set(rows.map(({ id }) => id))
}

export const hasInstanceAccess = async (userId: string): Promise<boolean> =>
  (await whoHasInstanceAccess([userId])).has(userId)
