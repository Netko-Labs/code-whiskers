import { organizationMember, repository } from '@code-whiskers/studio-domain'
import { and, eq, notInArray } from 'drizzle-orm'
import type { GithubSnapshot, Transaction } from './types'

/**
 * Drops the user from every installation GitHub answered for and left out. The installation itself
 * stays when its last member goes: memory, alert rules and destinations hang off it, and an answer
 * from GitHub is no reason to delete what people wrote.
 */
export const pruneMemberships = async (
  tx: Transaction,
  userId: string,
  { organizations, unreadInstallationIds }: GithubSnapshot,
): Promise<void> => {
  const kept = [...organizations.map((o) => o.installationId), ...unreadInstallationIds]
  await tx
    .delete(organizationMember)
    .where(
      and(
        eq(organizationMember.userId, userId),
        kept.length > 0 ? notInArray(organizationMember.installationId, kept) : undefined,
      ),
    )
}

/** Drops repositories their installation no longer holds, and what was set up on them. */
export const pruneRepositories = async (
  tx: Transaction,
  { installed }: GithubSnapshot,
): Promise<void> => {
  for (const { installationId, repositoryIds } of installed) {
    await tx
      .delete(repository)
      .where(
        and(
          eq(repository.installationId, installationId),
          repositoryIds.length > 0 ? notInArray(repository.id, repositoryIds) : undefined,
        ),
      )
  }
}
