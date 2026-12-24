import { ApprovedInstallationsSchema, organization, setting } from '@code-whiskers/studio-domain'
import { eq, sql } from 'drizzle-orm'
import { APPROVED_INSTALLATIONS_KEY } from '../../queries/installation'
import type { Transaction } from '../github'

/**
 * The approved ids, held until the transaction ends, so two people never decide over each other. The
 * first call on an instance from before approvals writes the list, with everything it is connected to.
 */
export async function lockApprovals(tx: Transaction): Promise<number[]> {
  await tx.execute(sql`
    INSERT INTO ${setting} (key, value)
    SELECT ${APPROVED_INSTALLATIONS_KEY},
      coalesce(jsonb_agg(${organization.installationId}), '[]'::jsonb)
    FROM ${organization}
    ON CONFLICT DO NOTHING
  `)
  const [row] = await tx
    .select({ value: setting.value })
    .from(setting)
    .where(eq(setting.key, APPROVED_INSTALLATIONS_KEY))
    .for('update')
  return ApprovedInstallationsSchema.parse(row?.value)
}

/** Only under `lockApprovals`. Without a user, the instance let it in by its own rules. */
export async function saveApprovals(
  tx: Transaction,
  installationIds: number[],
  userId: string | null = null,
): Promise<void> {
  // As a parameter bun-sql stores an array as one JSON string, which `@>` cannot look into.
  const value = sql`${JSON.stringify([...new Set(installationIds)])}::text::jsonb`
  await tx
    .update(setting)
    .set({ value, updatedBy: userId, updatedAt: new Date() })
    .where(eq(setting.key, APPROVED_INSTALLATIONS_KEY))
}
