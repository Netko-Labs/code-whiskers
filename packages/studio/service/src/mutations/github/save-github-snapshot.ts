import { db } from '@code-whiskers/studio-repository'
import { realtimeBus, SYNC_TOPICS } from '../../realtime'
import { announceNews } from '../../whiskers'
import { admitSnapshot, lockApprovals } from '../installation'
import { adoptReinstalled } from './adopt-reinstalled'
import { followLogins, followRenamed } from './follow-renamed'
import { pruneMemberships, pruneRepositories } from './prune-github'
import { shownOf } from './shown'
import type { GithubSnapshot, SavedSnapshot } from './types'
import { upsertMemberships, upsertOrganizations, upsertRepositories } from './upsert-github'

/**
 * Makes studio match what GitHub says this user can see, additions and removals alike. An
 * installation no member approved stops here. The tables read by `installation_id` still hold the
 * rows of one whose approval was taken back, for the day it is approved again. Every open console
 * and the worker hear of it, unless GitHub said what was known.
 */
export const saveGithubSnapshot = async (
  userId: string,
  snapshot: GithubSnapshot,
): Promise<SavedSnapshot> => {
  const { isNews, ...saved } = await db.transaction(async (tx) => {
    const listed = await lockApprovals(tx)
    const before = await shownOf(tx, userId, snapshot)
    await followLogins(tx, snapshot.organizations)
    const approved = await adoptReinstalled(tx, snapshot, listed)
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
      isNews: (await shownOf(tx, userId, snapshot)) !== before,
    }
  })
  if (isNews) {
    realtimeBus.publish(SYNC_TOPICS)
    void announceNews(snapshot.organizations.flatMap(({ accountId }) => accountId ?? []))
  }
  return saved
}
