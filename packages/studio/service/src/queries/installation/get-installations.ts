import {
  installationRequest,
  organization,
  organizationMember,
  repository,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, getTableColumns, sql } from 'drizzle-orm'
import { isApprovedInstallation, isListedInstallation } from './approved'
import type { InstallationRecord } from './types'

const inInstallation = (table: typeof organizationMember | typeof repository) =>
  eq(table.installationId, organization.installationId)

const connected = (userId: string) =>
  db
    .select({
      installationId: organization.installationId,
      login: organization.login,
      name: organization.name,
      avatarUrl: organization.avatarUrl,
      accountType: organization.accountType,
      syncedAt: organization.syncedAt,
      uninstalledAt: organization.uninstalledAt,
      isMine: sql<boolean>`EXISTS (SELECT 1 FROM ${organizationMember}
        WHERE ${and(inInstallation(organizationMember), eq(organizationMember.userId, userId))})`,
      members: db.$count(organizationMember, inInstallation(organizationMember)),
      repositories: db.$count(repository, inInstallation(repository)),
      watched: db.$count(
        repository,
        and(inInstallation(repository), eq(repository.isWatched, true)),
      ),
    })
    .from(organization)
    .where(isApprovedInstallation(organization.installationId))
    .orderBy(organization.login)

const requested = () =>
  db
    .select({
      ...getTableColumns(installationRequest),
      isListed: isListedInstallation(installationRequest.installationId),
    })
    .from(installationRequest)
    .orderBy(installationRequest.createdAt)

/**
 * Every installation this instance knows of, whoever belongs to it: the approved ones, those that
 * wait for a member to decide, and those a member ignored.
 */
export const getInstallations = async (userId: string): Promise<InstallationRecord[]> => {
  const [organizations, requests] = await Promise.all([connected(userId), requested()])
  return [
    ...organizations.map((row) => ({
      ...row,
      status: 'approved' as const,
      installedBy: null,
      requestedAt: null,
    })),
    ...requests.map(({ accountId: _, createdAt, isListed, isIgnored, ...row }) => ({
      ...row,
      name: null,
      status: isListed
        ? ('approved' as const)
        : isIgnored
          ? ('ignored' as const)
          : ('waiting' as const),
      isMine: false,
      requestedAt: createdAt,
      syncedAt: null,
      uninstalledAt: null,
      members: 0,
      repositories: 0,
      watched: 0,
    })),
  ]
}
