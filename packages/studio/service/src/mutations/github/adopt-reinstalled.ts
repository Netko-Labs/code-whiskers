import {
  alertFiring,
  alertRule,
  integration,
  memoryActivity,
  memoryNote,
  organization,
  organizationMember,
  repository,
  savedQuery,
  triageState,
} from '@code-whiskers/studio-domain'
import { and, eq, exists, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import { dropRequests, saveApprovals } from '../installation'
import type { GithubSnapshot, OrganizationInput, Transaction } from './types'
import { upsertOrganizations } from './upsert-github'

/**
 * Tables whose rows simply follow the installation; none can collide with the new one's. Decisions
 * go before notes, as whoever decides about a finding takes them, so neither waits for the other.
 */
const FOLLOWERS = [
  repository,
  triageState,
  memoryNote,
  memoryActivity,
  integration,
  savedQuery,
] as const

async function moveInstallation(tx: Transaction, from: number, to: number): Promise<void> {
  for (const table of FOLLOWERS) {
    await tx.update(table).set({ installationId: to }).where(eq(table.installationId, from))
  }
  // One default rule per project per installation: where the new one already has it, it wins.
  await tx.execute(sql`
    DELETE FROM ${alertRule} AS old USING ${alertRule} AS current
    WHERE old.installation_id = ${from} AND current.installation_id = ${to}
      AND old.default_for = current.default_for
  `)
  await tx.update(alertRule).set({ installationId: to }).where(eq(alertRule.installationId, from))
  await tx
    .update(alertFiring)
    .set({ installationId: to })
    .where(eq(alertFiring.installationId, from))
  await tx
    .insert(organizationMember)
    .select(
      tx
        .select({
          installationId: sql<number>`${to}`.as('installation_id'),
          userId: organizationMember.userId,
          syncedAt: organizationMember.syncedAt,
        })
        .from(organizationMember)
        .where(eq(organizationMember.installationId, from)),
    )
    .onConflictDoNothing()
  await dropRequests(tx, [from])
  await tx.delete(organization).where(eq(organization.installationId, from))
}

/**
 * A row saved before account ids were kept, whose installation is gone, never gets one. The login
 * alone could be someone else's by now; still holding one of its repositories proves the account.
 */
const isLegacyRowOf = (tx: Transaction, { login }: OrganizationInput, repositoryIds: number[]) =>
  and(
    isNull(organization.accountId),
    eq(sql`lower(${organization.login})`, login.toLowerCase()),
    exists(
      tx
        .select({ id: repository.id })
        .from(repository)
        .where(
          and(
            eq(repository.installationId, organization.installationId),
            inArray(repository.id, repositoryIds),
          ),
        ),
    ),
  )

/**
 * GitHub gives a reinstalled App a new installation id, and an account has only one at a time: any
 * other row for the same account is the one before, so what people set up there moves over, and so
 * does its approval, if it has one. By account id, since a login can be given up and taken by
 * someone else. Returns the ids approved after the moves.
 */
export const adoptReinstalled = async (
  tx: Transaction,
  { organizations, repositories }: GithubSnapshot,
  approved: number[],
): Promise<number[]> => {
  let ids = approved
  for (const current of organizations) {
    const { installationId, accountId } = current
    if (!accountId) continue
    const held = repositories.filter((r) => r.installationId === installationId).map((r) => r.id)
    const previous = await tx
      .select({ installationId: organization.installationId })
      .from(organization)
      .where(
        and(
          ne(organization.installationId, installationId),
          or(eq(organization.accountId, accountId), isLegacyRowOf(tx, current, held)),
        ),
      )
    if (previous.length === 0) continue
    await upsertOrganizations(tx, [current])
    for (const row of previous) {
      await moveInstallation(tx, row.installationId, installationId)
      ids = ids.map((id) => (id === row.installationId ? installationId : id))
    }
    await saveApprovals(tx, ids)
  }
  return ids
}
