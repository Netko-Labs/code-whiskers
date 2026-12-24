import {
  alertFiring,
  alertRule,
  integration,
  memoryActivity,
  memoryNote,
  organization,
  organizationMember,
  repository,
  triageState,
} from '@code-whiskers/studio-domain'
import { and, eq, isNull, ne, or, sql } from 'drizzle-orm'
import type { OrganizationInput, Transaction } from './types'

/** Tables whose rows simply follow the installation; none can collide with the new one's. */
const FOLLOWERS = [repository, memoryNote, memoryActivity, integration, triageState] as const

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
  await tx.delete(organization).where(eq(organization.installationId, from))
}

/**
 * GitHub gives a reinstalled App a new installation id, and an account has only one at a time: any
 * other row for the same account is the one before, so what people set up there moves over. By
 * account id, since a login can be given up and taken by someone else; the login only speaks for
 * rows saved before the id was kept, which a removed installation never gets filled in.
 */
export const adoptReinstalled = async (
  tx: Transaction,
  organizations: OrganizationInput[],
): Promise<void> => {
  for (const { installationId, accountId, login } of organizations) {
    if (!accountId) continue
    const isSameAccount = or(
      eq(organization.accountId, accountId),
      and(
        isNull(organization.accountId),
        eq(sql`lower(${organization.login})`, login.toLowerCase()),
      ),
    )
    const previous = await tx
      .select({ installationId: organization.installationId })
      .from(organization)
      .where(and(isSameAccount, ne(organization.installationId, installationId)))
    for (const row of previous) await moveInstallation(tx, row.installationId, installationId)
  }
}
