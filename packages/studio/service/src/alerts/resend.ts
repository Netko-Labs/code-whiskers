import { alertFiring, alertRule } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { type Destination, destinationsOf, type SendOptions } from '../integrations'
import { isInstallationMember } from '../queries/github'
import { realtimeBus } from '../realtime'
import { deliverFiring } from './delivery'
import type { ResendOutcome } from './types'
import { firingStatusOf, isSending, toPending } from './utils'

/** Owes the firing to wherever its rule points today, except who already got it. */
const oweAgain = async (id: string, now: Date): Promise<ResendOutcome | 'owed'> =>
  await db.transaction(async (tx) => {
    const [firing] = await tx.select().from(alertFiring).where(eq(alertFiring.id, id)).for('update')
    if (!firing) return 'missing'
    if (isSending(firing.deliveries)) return 'sending'
    const [rule] = await tx.select().from(alertRule).where(eq(alertRule.id, firing.ruleId))
    if (!rule) return 'missing'

    const destinations = await destinationsOf(rule.installationId, rule, tx)
    if (destinations.length === 0) return 'no_destination'
    const reached = firing.deliveries.filter(({ isDelivered }) => isDelivered)
    const left = destinations.filter(
      (destination) => !reached.some(({ integrationId }) => integrationId === destination.id),
    )
    if (left.length === 0) return 'delivered'

    // What it last answered stands until it answers again: the alert is late, not new.
    const lastErrorOf = (destination: Destination) =>
      firing.deliveries.find(({ integrationId }) => integrationId === destination.id)?.error ?? null
    const owed = left.map((destination) => ({
      ...toPending(destination, now),
      error: lastErrorOf(destination),
    }))
    const deliveries = [...reached, ...owed]
    await tx
      .update(alertFiring)
      .set({ deliveries, status: firingStatusOf(deliveries) })
      .where(eq(alertFiring.id, id))
    return 'owed'
  })

export const resendAlertFiring = async (
  userId: string,
  id: string,
  options: SendOptions = {},
): Promise<ResendOutcome> => {
  const [row] = await db
    .select({ installationId: alertFiring.installationId })
    .from(alertFiring)
    .where(eq(alertFiring.id, id))
    .limit(1)
  if (!row || !(await isInstallationMember(userId, row.installationId))) return 'missing'
  const outcome = await oweAgain(id, new Date())
  // Already on its way, maybe in another container: starting it here too would send it twice.
  if (outcome !== 'owed') return outcome
  realtimeBus.publish(['alerts'])
  void deliverFiring(id, options)
  return 'sending'
}
