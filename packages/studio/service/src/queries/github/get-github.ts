import { organization, organizationMember, repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, getTableColumns, inArray, sql } from 'drizzle-orm'
import type { RepositoryScope } from '../../shared'
import { isApprovedInstallation, isInstanceClaimed } from '../installation'

export type Organization = typeof organization.$inferSelect
export type Repository = typeof repository.$inferSelect
export type RepositoryReviewSettings = Pick<
  Repository,
  'isWatched' | 'isDocsOnlySkipped' | 'docsPaths'
>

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
    .limit(200)
}

/** GitHub names are case-insensitive; the row carries the canonical casing. */
export const getRepositoryForUser = async (
  userId: string,
  scope: RepositoryScope,
): Promise<Repository | null> => {
  const [row] = await db
    .select({ repository })
    .from(repository)
    .innerJoin(organizationMember, eq(organizationMember.installationId, repository.installationId))
    .where(
      and(
        eq(organizationMember.userId, userId),
        eq(sql`lower(${repository.owner})`, scope.owner.toLowerCase()),
        eq(sql`lower(${repository.name})`, scope.name.toLowerCase()),
      ),
    )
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
 * How whiskers should treat this repository; null when studio has never synced it. One whose
 * installation lost its approval reads as paused.
 */
export const getRepositoryWatch = async (
  slug: string,
): Promise<RepositoryReviewSettings | null> => {
  const [owner, name] = slug.split('/')
  if (!owner || !name) return null
  const [row] = await db
    .select({
      isWatched: sql<boolean>`${repository.isWatched} AND ${isApprovedInstallation(repository.installationId)}`,
      isDocsOnlySkipped: repository.isDocsOnlySkipped,
      docsPaths: repository.docsPaths,
    })
    .from(repository)
    .where(
      and(
        eq(sql`lower(${repository.owner})`, owner.toLowerCase()),
        eq(sql`lower(${repository.name})`, name.toLowerCase()),
      ),
    )
    .limit(1)
  return row ?? null
}

/**
 * Anyone with a GitHub account can sign in, and anyone can install a public App, so neither is
 * access. A user reads the worker's data once they belong to an installation a member approved —
 * except on a fresh instance with none connected, where the first operator has to get in to do it.
 */
export const hasInstanceAccess = async (userId: string): Promise<boolean> => {
  const [member] = await db
    .select({ userId: organizationMember.userId })
    .from(organizationMember)
    .where(
      and(
        eq(organizationMember.userId, userId),
        isApprovedInstallation(organizationMember.installationId),
      ),
    )
    .limit(1)
  return !!member || !(await isInstanceClaimed())
}
