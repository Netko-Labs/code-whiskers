import { type InstallationSeen, organization } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, type SQL } from 'drizzle-orm'
import { isInstanceClaimed, isListedInstallation } from '../../queries/installation'
import { realtimeBus } from '../../realtime'
import type { Transaction } from '../github'
import { lockApprovals, saveApprovals } from './approvals'
import { dropRequests, noteRequests } from './requests'

async function isApprovedAccount(tx: Transaction, accountId: number): Promise<boolean> {
  const [row] = await tx
    .select({ installationId: organization.installationId })
    .from(organization)
    .where(
      and(eq(organization.accountId, accountId), isListedInstallation(organization.installationId)),
    )
    .limit(1)
  return !!row
}

const setUninstalled = (tx: Transaction, which: SQL, uninstalledAt: Date | null) =>
  tx.update(organization).set({ uninstalledAt }).where(which)

/**
 * One of GitHub's webhooks named an installation that is not on the list. On an approved account it
 * is a reinstall, and on an instance nobody has connected yet the first one lets itself in, so pull
 * requests are reviewed before anyone signs in. Any other waits for a member.
 */
export const seeInstallation = async ({
  installationId,
  account,
  installedBy,
}: InstallationSeen): Promise<void> => {
  const isNews = await db.transaction(async (tx) => {
    const approved = await lockApprovals(tx)
    // An uninstalled mark stays: GitHub gives no id twice, so this webhook is older than the mark.
    if (approved.includes(installationId)) return false
    const isReinstall = await isApprovedAccount(tx, account.id)
    const isFirst = approved.length === 0 && !(await isInstanceClaimed(tx))
    if (isReinstall || isFirst) await saveApprovals(tx, [...approved, installationId])
    if (isReinstall) {
      await setUninstalled(tx, eq(organization.accountId, account.id), null)
      return true
    }
    await noteRequests(tx, [
      {
        installationId,
        accountId: account.id,
        login: account.login,
        avatarUrl: account.avatarUrl,
        accountType: account.type,
        installedBy: installedBy ?? (account.type === 'User' ? account.login : null),
      },
    ])
    return true
  })
  if (isNews) realtimeBus.publish(['repositories'])
}

/** The App was uninstalled. An approved account stays approved for the day it comes back. */
export const forgetInstallation = async (installationId: number): Promise<void> => {
  await db.transaction(async (tx) => {
    const approved = await lockApprovals(tx)
    await dropRequests(tx, [installationId])
    await setUninstalled(tx, eq(organization.installationId, installationId), new Date())
    if (approved.includes(installationId) && !(await isInstanceClaimed(tx))) {
      await saveApprovals(
        tx,
        approved.filter((id) => id !== installationId),
      )
    }
  })
  realtimeBus.publish(['repositories'])
}
