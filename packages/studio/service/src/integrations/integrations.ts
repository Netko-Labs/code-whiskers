import {
  alertRule,
  type IntegrationCreate,
  type IntegrationUpdate,
  integration,
  organization,
  organizationMember,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, sql } from 'drizzle-orm'
import { isInstallationMember } from '../queries/github'
import { realtimeBus } from '../realtime'
import { encrypt } from '../shared'
import { addressProblemOf } from './address-guard'
import { sendTo, urlIn } from './destinations'
import type { AddressProblem, DeliveryResult, IntegrationRecord } from './types'

const COLUMNS = {
  id: integration.id,
  installationId: integration.installationId,
  organization: organization.login,
  kind: integration.kind,
  name: integration.name,
  urlHost: integration.urlHost,
  urlEncrypted: integration.urlEncrypted,
  lastDeliveredAt: integration.lastDeliveredAt,
  lastError: integration.lastError,
  createdAt: integration.createdAt,
}

export const getIntegrationsForUser = async (userId: string): Promise<IntegrationRecord[]> => {
  const rows = await db
    .select(COLUMNS)
    .from(integration)
    .innerJoin(organization, eq(organization.installationId, integration.installationId))
    .innerJoin(
      organizationMember,
      and(
        eq(organizationMember.installationId, integration.installationId),
        eq(organizationMember.userId, userId),
      ),
    )
    .orderBy(desc(integration.createdAt))
  return rows.map(({ urlEncrypted, ...row }) => ({
    ...row,
    isReadable: urlIn(urlEncrypted) !== null,
  }))
}

const storedUrl = (url: string) => ({ urlEncrypted: encrypt(url), urlHost: new URL(url).host })

export const createIntegration = async (
  userId: string,
  { url, ...input }: IntegrationCreate,
): Promise<{ id: string } | AddressProblem | null> => {
  if (!(await isInstallationMember(userId, input.installationId))) return null
  const problem = await addressProblemOf(url)
  if (problem) return problem
  const [row] = await db
    .insert(integration)
    .values({ ...input, ...storedUrl(url), createdBy: userId })
    .returning({ id: integration.id })
  realtimeBus.publish(['alerts'])
  return row ?? null
}

async function editable(userId: string, id: string) {
  const [row] = await db.select().from(integration).where(eq(integration.id, id)).limit(1)
  if (!row || !(await isInstallationMember(userId, row.installationId))) return null
  return row
}

/** Rules hold on to it: they name the destination, not its address. */
export const updateIntegration = async (
  userId: string,
  id: string,
  { url, ...patch }: IntegrationUpdate,
): Promise<{ id: string } | AddressProblem | null> => {
  if (!(await editable(userId, id))) return null
  const problem = url ? await addressProblemOf(url) : null
  if (problem) return problem
  await db
    .update(integration)
    // What was delivered or refused before says nothing about the new address.
    .set({ ...patch, ...(url && { ...storedUrl(url), lastDeliveredAt: null, lastError: null }) })
    .where(eq(integration.id, id))
  realtimeBus.publish(['alerts'])
  return { id }
}

export const deleteIntegration = async (userId: string, id: string): Promise<boolean> => {
  if (!(await editable(userId, id))) return false
  await db.transaction(async (tx) => {
    await tx
      .update(alertRule)
      .set({ destinationIds: sql`array_remove(${alertRule.destinationIds}, ${id}::uuid)` })
      .where(sql`${id}::uuid = any(${alertRule.destinationIds})`)
    await tx.delete(integration).where(eq(integration.id, id))
  })
  realtimeBus.publish(['alerts'])
  return true
}

/** One attempt: someone is waiting to hear whether the address works. */
export const testIntegration = async (
  userId: string,
  id: string,
): Promise<DeliveryResult | null> => {
  const row = await editable(userId, id)
  if (!row) return null
  const outcome = await sendTo(
    id,
    { title: 'CodeWhiskers test', text: `This channel will receive alerts for ${row.name}.` },
    { maxAttempts: 1 },
  )
  realtimeBus.publish(['alerts'])
  return outcome.isDelivered
    ? { delivered: 1, failed: 0, error: null }
    : { delivered: 0, failed: 1, error: outcome.error }
}
