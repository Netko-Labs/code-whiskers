import { installationRequest } from '@code-whiskers/studio-domain'
import { eq, inArray, sql } from 'drizzle-orm'
import type { OrganizationInput, Transaction } from '../github'
import type { InstallationRequestInput } from './types'

/** Only its owner can install an App on a personal account; for an organization GitHub has to say. */
export const requestFrom = ({
  installationId,
  accountId,
  login,
  avatarUrl,
  accountType,
}: OrganizationInput): InstallationRequestInput => ({
  installationId,
  accountId,
  login,
  avatarUrl,
  accountType,
  installedBy: accountType === 'User' ? login : null,
})

/** Remembers what waits for a member; what was ignored stays ignored. Returns those still waiting. */
export async function noteRequests(
  tx: Transaction,
  requests: InstallationRequestInput[],
): Promise<string[]> {
  if (requests.length === 0) return []
  const rows = await tx
    .insert(installationRequest)
    .values(requests)
    .onConflictDoUpdate({
      target: installationRequest.installationId,
      set: {
        accountId: sql`coalesce(excluded.account_id, ${installationRequest.accountId})`,
        login: sql`excluded.login`,
        avatarUrl: sql`coalesce(excluded.avatar_url, ${installationRequest.avatarUrl})`,
        installedBy: sql`coalesce(excluded.installed_by, ${installationRequest.installedBy})`,
      },
    })
    .returning({ login: installationRequest.login, isIgnored: installationRequest.isIgnored })
  return rows.filter((row) => !row.isIgnored).map((row) => row.login)
}

export async function dropRequests(tx: Transaction, installationIds: number[]): Promise<void> {
  if (installationIds.length === 0) return
  await tx
    .delete(installationRequest)
    .where(inArray(installationRequest.installationId, installationIds))
}

export async function setRequestIgnored(tx: Transaction, installationId: number): Promise<boolean> {
  const rows = await tx
    .update(installationRequest)
    .set({ isIgnored: true })
    .where(eq(installationRequest.installationId, installationId))
    .returning({ installationId: installationRequest.installationId })
  return rows.length > 0
}
