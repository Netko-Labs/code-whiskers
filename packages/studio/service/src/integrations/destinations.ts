import { createLogger } from '@code-whiskers/logger'
import { integration } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, asc, eq, inArray } from 'drizzle-orm'
import { decrypt } from '../shared'
import { postNotice, sendWithRetries } from './deliver'
import { DeliveryError } from './delivery-error'
import type { DeliveryTarget, Destination, Notice, SendOptions, SendOutcome } from './types'

const logger = createLogger('studio-delivery')

export const hasDestination = async (installationId: number): Promise<boolean> => {
  const [row] = await db
    .select({ id: integration.id })
    .from(integration)
    .where(eq(integration.installationId, installationId))
    .limit(1)
  return Boolean(row)
}

/** The destinations a rule names, or every one on its installation. */
export const destinationsOf = async (
  installationId: number,
  target: DeliveryTarget,
  client: Pick<typeof db, 'select'> = db,
): Promise<Destination[]> => {
  if (!target.notifyAll && target.destinationIds.length === 0) return []
  return await client
    .select({ id: integration.id, name: integration.name, kind: integration.kind })
    .from(integration)
    .where(
      and(
        eq(integration.installationId, installationId),
        target.notifyAll ? undefined : inArray(integration.id, target.destinationIds),
      ),
    )
    .orderBy(asc(integration.createdAt))
}

/** Null for one stored under another ENCRYPTION_KEY. */
export function urlIn(encrypted: string): string | null {
  try {
    return decrypt(encrypted)
  } catch {
    return null
  }
}

/** Reads the destination for every attempt, so one re-pointed while a retry waits is used. */
async function sendOnce(integrationId: string, notice: Notice): Promise<void> {
  const [row] = await db
    .select()
    .from(integration)
    .where(eq(integration.id, integrationId))
    .limit(1)
  if (!row) throw new DeliveryError('was removed', {})
  const url = urlIn(row.urlEncrypted)
  if (url === null) {
    throw new DeliveryError('has a URL this instance can no longer read: enter it again', {})
  }
  await postNotice(row.kind, url, notice)
}

/** Sends to one destination and leaves how that went on it. Never throws. */
export const sendTo = async (
  integrationId: string,
  notice: Notice,
  options?: SendOptions,
): Promise<SendOutcome> => {
  const outcome = await sendWithRetries(() => sendOnce(integrationId, notice), options)
  try {
    await db
      .update(integration)
      .set(
        outcome.isDelivered
          ? { lastDeliveredAt: new Date(), lastError: null }
          : { lastError: outcome.error },
      )
      .where(eq(integration.id, integrationId))
  } catch (error) {
    logger.warn({ integrationId, err: error }, 'how a delivery went was not noted')
  }
  return outcome
}
