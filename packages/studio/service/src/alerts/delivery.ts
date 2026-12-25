import { createLogger } from '@code-whiskers/logger'
import { type AlertDeliveryRecord, alertFiring } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, sql } from 'drizzle-orm'
import { type SendOptions, sendTo } from '../integrations'
import { realtimeBus } from '../realtime'
import { RESUME_AFTER_MS } from './constants'
import { firingStatusOf, isSending } from './utils'

const logger = createLogger('studio-alert-delivery')

// Shared through the process: the HTTP routes and the server's plugins can be separate module
// graphs, and both need to know what is on its way.
const RUNS_KEY = Symbol.for('code-whiskers.alert-deliveries')
const registry = globalThis as typeof globalThis & { [RUNS_KEY]?: Map<string, Promise<void>> }
const runs = registry[RUNS_KEY] ?? new Map<string, Promise<void>>()
registry[RUNS_KEY] = runs

async function deliver(id: string, options: SendOptions): Promise<void> {
  const [firing] = await db.select().from(alertFiring).where(eq(alertFiring.id, id)).limit(1)
  if (!firing) return
  const { title, text, url, deliveries } = firing
  const notice = { title, text, ...(url && { url }) }

  /** An issue that is deleted while an attempt waits takes its alert along, or its line out of one. */
  const isDue = async () => {
    const [latest] = await db
      .select({ text: alertFiring.text })
      .from(alertFiring)
      .where(eq(alertFiring.id, id))
    if (latest) notice.text = latest.text
    return latest !== undefined
  }

  // One write at a time, each with the latest of all of them: two destinations settling together
  // must not overwrite each other.
  let saving = Promise.resolve()
  const save = (index: number, patch: Partial<AlertDeliveryRecord>) => {
    const current = deliveries[index]
    if (current) deliveries[index] = { ...current, ...patch }
    saving = saving
      .catch(() => undefined)
      .then(async () => {
        await db
          .update(alertFiring)
          .set({ deliveries, status: firingStatusOf(deliveries) })
          .where(eq(alertFiring.id, id))
        realtimeBus.publish(['alerts'])
      })
    return saving
  }

  await Promise.all(
    deliveries.map(async ({ integrationId, pendingSince }, index) => {
      if (!pendingSince) return
      const outcome = await sendTo(integrationId, notice, {
        ...options,
        isDue,
        onRetry: (attempts, error) => {
          save(index, { attempts, error }).catch(() => undefined)
        },
      })
      await save(index, { ...outcome, pendingSince: null })
    }),
  )
}

/** Sends what a firing still owes its destinations; asking twice joins the run under way. */
export const deliverFiring = (id: string, options: SendOptions = {}): Promise<void> => {
  const running = runs.get(id)
  if (running) return running
  const run = deliver(id, options)
    .catch((error) => {
      logger.error({ firingId: id, err: error }, 'alert delivery broke off')
    })
    .finally(() => runs.delete(id))
  runs.set(id, run)
  return run
}

/** Everything on its way right now, settled. */
export const settleDeliveries = async (): Promise<void> => {
  await Promise.all(runs.values())
}

const isCutOff = (deliveries: AlertDeliveryRecord[], now: number): boolean =>
  isSending(deliveries) &&
  deliveries.every(
    ({ pendingSince }) => !pendingSince || Date.parse(pendingSince) < now - RESUME_AFTER_MS,
  )

/** Without the ones that had nowhere to go, which stay `undelivered` for good. */
export const firingsUnderWay = () => {
  // bun-sql stores jsonb as a JSON string; unwrapped, that and a real array read the same.
  const deliveries = sql`${alertFiring.deliveries} #>> '{}'`
  return db
    .select({ id: alertFiring.id, deliveries: alertFiring.deliveries })
    .from(alertFiring)
    .where(and(eq(alertFiring.status, 'undelivered'), sql`${deliveries} <> '[]'`))
}

/** Containers overlap during a deploy and each sweeps: whoever renews the wait does the sending. */
const claim = async (id: string, now: number): Promise<boolean> =>
  await db.transaction(async (tx) => {
    const [firing] = await tx
      .select({ deliveries: alertFiring.deliveries })
      .from(alertFiring)
      .where(eq(alertFiring.id, id))
      .for('update')
    if (!firing || !isCutOff(firing.deliveries, now)) return false
    const pendingSince = new Date(now).toISOString()
    const deliveries = firing.deliveries.map((delivery) =>
      delivery.pendingSince ? { ...delivery, pendingSince } : delivery,
    )
    await tx.update(alertFiring).set({ deliveries }).where(eq(alertFiring.id, id))
    return true
  })

/** Picks up what a restart cut off. Returns how many firings this process took on. */
export const resumeDeliveries = async (
  now = Date.now(),
  options: SendOptions = {},
): Promise<number> => {
  const rows = await firingsUnderWay()
  const resumed = await Promise.all(
    rows
      .filter(({ id, deliveries }) => !runs.has(id) && isCutOff(deliveries, now))
      .map(async ({ id }) => {
        if (!(await claim(id, now))) return false
        await deliverFiring(id, options)
        return true
      }),
  )
  return resumed.filter(Boolean).length
}
