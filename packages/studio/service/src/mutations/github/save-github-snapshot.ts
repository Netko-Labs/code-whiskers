import { db } from '@code-whiskers/studio-repository'
import { admitSnapshot, lockApprovals } from '../installation'
import { adoptReinstalled } from './adopt-reinstalled'
import { followRenamed } from './follow-renamed'
import { pruneMemberships, pruneRepositories } from './prune-github'
import type { GithubSnapshot, SavedSnapshot } from './types'
import { upsertMemberships, upsertOrganizations, upsertRepositories } from './upsert-github'

/**
 * Makes studio match what GitHub says this user can see, additions and removals alike. An
 * installation no member approved stops here. The tables read by `installation_id` still hold the
 * rows of one whose approval was taken back, for the day it is approved again.
 */
export const saveGithubSnapshot = async (
  userId: string,
  snapshot: GithubSnapshot,
): Promise<SavedSnapshot> =>
  await db.transaction(async (tx) => {
    const approved = await adoptReinstalled(tx, snapshot, await lockApprovals(tx))
    const admitted = await admitSnapshot(tx, userId, snapshot, approved)
    await upsertOrganizations(tx, admitted.organizations)
    await upsertMemberships(
      tx,
      userId,
      admitted.organizations.map((o) => o.installationId),
    )
    await followRenamed(tx, admitted.repositories)
    await upsertRepositories(tx, admitted.repositories)

    await pruneMemberships(tx, userId, admitted)
    await pruneRepositories(tx, admitted)
    return {
      organizations: admitted.organizations.length,
      repositories: admitted.repositories.length,
      waiting: admitted.waiting,
    }
  })
