import { organizationMember, repository } from '@code-whiskers/studio-domain'
import { and, count, eq, inArray, notInArray } from 'drizzle-orm'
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

/**
 * GitHub lists only the repositories this user can access, so another member may
 * see more. A sole member's listing is the whole truth; anything else is left alone.
 */
export const pruneRepositories = async (
  tx: Transaction,
  snapshot: GithubSnapshot,
): Promise<void> => {
  if (snapshot.listedInstallationIds.length === 0) return
  const soleMember = await tx
    .select({ installationId: organizationMember.installationId })
    .from(organizationMember)
    .where(inArray(organizationMember.installationId, snapshot.listedInstallationIds))
    .groupBy(organizationMember.installationId)
    .having(eq(count(), 1))

  for (const { installationId } of soleMember) {
    const keep = snapshot.repositories
      .filter((r) => r.installationId === installationId)
      .map((r) => r.id)
    await tx
      .delete(repository)
      .where(
        and(
          eq(repository.installationId, installationId),
          keep.length > 0 ? notInArray(repository.id, keep) : undefined,
        ),
      )
  }
}
