import {
  ALERT_RATE_TRIGGERS,
  type AlertFire,
  alertFiring,
  alertRule,
  FIRING_RETENTION_DAYS,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, gt, lt, or, sql } from 'drizzle-orm'
import { destinationsOf } from '../integrations'
import type { Transaction } from '../mutations'
import { realtimeBus } from '../realtime'
import { deliverFiring } from './delivery'
import type { FireOptions, FireOutcome } from './types'
import { firingStatusOf, isLiveRule, isOncePerSubject, toPending } from './utils'

const RATE_TRIGGERS: readonly string[] = ALERT_RATE_TRIGGERS
const DAY_MS = 86_400_000

/** A rate rule stays `firing` until its condition clears; an event is over once it is told. */
const isLasting = ({ trigger }: AlertFire) => !trigger || RATE_TRIGGERS.includes(trigger)

/**
 * At most once per subject per action interval, across the rule's triggers; a new issue or a
 * review is news exactly once. A firing that reached nobody counts too: it is retried and can be
 * sent again, and a dead webhook must not log one more failure every minute.
 */
async function isThrottled(
  tx: Transaction,
  rule: typeof alertRule.$inferSelect,
  { subject, trigger }: AlertFire,
  now: Date,
): Promise<boolean> {
  if (!subject) return false
  const since = new Date(now.getTime() - rule.actionIntervalMinutes * 60_000)
  const [hit] = await tx
    .select({ id: alertFiring.id })
    .from(alertFiring)
    .where(
      and(
        eq(alertFiring.ruleId, rule.id),
        eq(alertFiring.subjectKind, subject.kind),
        eq(alertFiring.subjectRef, subject.ref),
        or(
          gt(alertFiring.createdAt, since),
          trigger && isOncePerSubject(trigger) ? eq(alertFiring.trigger, trigger) : sql`false`,
        ),
      ),
    )
    .limit(1)
  return Boolean(hit)
}

/** Writes the firing down before anything is sent, so an alert is never lost to its delivery. */
export async function recordFiring(
  tx: Transaction,
  id: string,
  alert: AlertFire,
  now: Date,
): Promise<FireOutcome | null> {
  // Locked: a regression and an evaluation pass can report the same subject at once.
  const [rule] = await tx.select().from(alertRule).where(eq(alertRule.id, id)).for('update')
  if (!rule || !isLiveRule(rule)) return null
  if (await isThrottled(tx, rule, alert, now)) return { firingId: null, isThrottled: true }

  const deliveries = (await destinationsOf(rule.installationId, rule, tx)).map((destination) =>
    toPending(destination, now),
  )
  const [firing] = await tx
    .insert(alertFiring)
    .values({
      ruleId: rule.id,
      installationId: rule.installationId,
      trigger: alert.trigger ?? null,
      subjectKind: alert.subject?.kind ?? null,
      subjectRef: alert.subject?.ref ?? null,
      projectId: alert.projectId ?? null,
      title: alert.title,
      text: alert.text,
      url: alert.url ?? null,
      status: firingStatusOf(deliveries),
      deliveries,
      createdAt: now,
    })
    .returning({ id: alertFiring.id })
  await tx
    .update(alertRule)
    .set({ lastFiredAt: now, ...(isLasting(alert) && { state: 'firing' as const }) })
    .where(eq(alertRule.id, rule.id))
  // The whole account's: a rule that has gone quiet would keep its own for good.
  await tx
    .delete(alertFiring)
    .where(
      and(
        eq(alertFiring.installationId, rule.installationId),
        lt(alertFiring.createdAt, new Date(now.getTime() - FIRING_RETENTION_DAYS * DAY_MS)),
      ),
    )
  return { firingId: firing?.id ?? null, isThrottled: false }
}

/** It had gone quiet and holds again inside the interval: nothing to send, but not over either. */
async function markFiringAgain(id: string): Promise<void> {
  const changed = await db
    .update(alertRule)
    .set({ state: 'firing' })
    .where(and(eq(alertRule.id, id), eq(alertRule.state, 'armed')))
    .returning({ id: alertRule.id })
  if (changed.length > 0) realtimeBus.publish(['alerts'])
}

/** Answers once the firing is on record; delivery goes on without the caller. */
export const fireAlertRule = async (
  id: string,
  alert: AlertFire,
  { now = new Date(), ...sending }: FireOptions = {},
): Promise<FireOutcome | null> => {
  const outcome = await db.transaction((tx) => recordFiring(tx, id, alert, now))
  if (outcome?.isThrottled && isLasting(alert)) await markFiringAgain(id)
  if (outcome?.firingId) {
    realtimeBus.publish(['alerts'])
    void deliverFiring(outcome.firingId, sending)
  }
  return outcome
}
