import { isInstanceClaimed } from '../../queries/installation'
import type { GithubSnapshot, Transaction } from '../github'
import { saveApprovals } from './approvals'
import { dropRequests, noteRequests, requestFrom } from './requests'
import type { AdmittedSnapshot } from './types'

/**
 * On an instance nobody has connected there is no member to ask, so the first installation a person
 * signs in with approves itself. Only that one stays on the list: what a webhook put there before
 * anyone signed in could be a stranger's.
 */
async function claim(
  tx: Transaction,
  userId: string,
  brought: number[],
  approved: number[],
): Promise<number[]> {
  const known = brought.filter((id) => approved.includes(id))
  const claimed = known.length > 0 ? known : [Math.min(...brought)]
  await saveApprovals(tx, claimed, userId)
  return claimed
}

/**
 * Narrows what GitHub says a person can reach to the installations a member approved. The others are
 * noted for a member to decide, and nothing else about them is saved.
 */
export async function admitSnapshot(
  tx: Transaction,
  userId: string,
  snapshot: GithubSnapshot,
  approved: number[],
): Promise<AdmittedSnapshot> {
  const brought = snapshot.organizations.map((o) => o.installationId)
  const isFirst = brought.length > 0 && !(await isInstanceClaimed(tx))
  const allowed = isFirst ? await claim(tx, userId, brought, approved) : approved
  const isIn = (row: { installationId: number }) => allowed.includes(row.installationId)

  const organizations = snapshot.organizations.filter(isIn)
  await dropRequests(
    tx,
    organizations.map((o) => o.installationId),
  )
  const waiting = await noteRequests(
    tx,
    snapshot.organizations.filter((o) => !isIn(o)).map(requestFrom),
  )
  return {
    organizations,
    repositories: snapshot.repositories.filter(isIn),
    installed: snapshot.installed.filter(isIn),
    unreadInstallationIds: snapshot.unreadInstallationIds,
    waiting,
  }
}
