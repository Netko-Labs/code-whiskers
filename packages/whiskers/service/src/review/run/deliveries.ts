import { createLogger } from '@code-whiskers/logger'
import { githubAppOctokit, noteDeliveries } from '../../github-access'
import {
  DELIVERY_LOOKBACK_MS,
  DELIVERY_OVERLAP_MS,
  MAX_DELIVERY_PAGES,
  MAX_REDELIVERIES_PER_PASS,
  REDELIVERED_ACTIONS,
  REDELIVERY_BACKOFF_MS,
} from './constants'
import type { AppOctokit, LostEvent, WebhookDelivery } from './types'

const logger = createLogger('whiskers-review')

/** Attempts at events that have not arrived yet, so that a pass only reads what is new. */
let undelivered: WebhookDelivery[] = []
let readUntil = 0

/** As little known of the list as when the process starts. */
export function forgetDeliveries(): void {
  undelivered = []
  readUntil = 0
}

const isDelivered = ({ statusCode }: WebhookDelivery): boolean =>
  statusCode >= 200 && statusCode < 300

const isWorthIt = ({ event, action }: WebhookDelivery): boolean =>
  action !== null && (REDELIVERED_ACTIONS[event]?.includes(action) ?? false)

/** The events that never got through: GitHub gives up after one attempt. */
export function lostEvents(deliveries: readonly WebhookDelivery[]): LostEvent[] {
  const events = new Map<string, WebhookDelivery[]>()
  for (const delivery of deliveries.toSorted((a, b) => a.deliveredAt - b.deliveredAt)) {
    events.set(delivery.guid, [...(events.get(delivery.guid) ?? []), delivery])
  }
  return [...events.values()].flatMap((attempts) => {
    const last = attempts.at(-1)
    return last && !attempts.some(isDelivered) ? [{ attempts, last }] : []
  })
}

/**
 * The attempts to repeat now, the oldest event first. Each failure doubles the wait before the
 * next try, so an outage of hours is outlasted without knocking all the time.
 */
export function dueRedeliveries(
  deliveries: readonly WebhookDelivery[],
  now: number,
): WebhookDelivery[] {
  return lostEvents(deliveries)
    .filter(({ last }) => isWorthIt(last))
    .filter(
      ({ attempts, last }) =>
        last.deliveredAt + REDELIVERY_BACKOFF_MS * 2 ** (attempts.length - 1) <= now,
    )
    .slice(0, MAX_REDELIVERIES_PER_PASS)
    .map(({ last }) => last)
}

async function readDeliveries(octokit: AppOctokit, since: number): Promise<WebhookDelivery[]> {
  const read: WebhookDelivery[] = []
  let pages = 0
  // Newest first.
  for await (const { data } of octokit.paginate.iterator('GET /app/hook/deliveries', {
    per_page: 100,
  })) {
    for (const { id, guid, event, action, delivered_at, status_code } of data) {
      const deliveredAt = Date.parse(delivered_at)
      if (deliveredAt < since) return read
      read.push({ id, guid, event, action, deliveredAt, statusCode: status_code })
    }
    pages += 1
    if (pages === MAX_DELIVERY_PAGES) break
  }
  return read
}

async function redeliver(octokit: AppOctokit, delivery: WebhookDelivery): Promise<void> {
  const { id, event, action } = delivery
  const deliveredAt = new Date(delivery.deliveredAt)
  try {
    await octokit.request('POST /app/hook/deliveries/{delivery_id}/attempts', {
      // SAFETY: GitHub's ids outgrow a double, so octokit parses the large ones as bigint and
      // spells either in a URL; only its parameter type has not caught up.
      delivery_id: id as number,
    })
    logger.info({ event, action, deliveredAt }, 'asked GitHub for a lost webhook again')
  } catch (error) {
    logger.warn({ event, action, err: error }, 'lost webhook not delivered again')
  }
}

/**
 * GitHub delivers a webhook once. One that fell into a deploy or an outage is asked for again, and
 * arrives as if nothing had happened: a push already reviewed is not reviewed twice, and one that
 * is no longer the newest is not reviewed at all.
 */
export async function redeliverLostWebhooks(now = Date.now()): Promise<void> {
  const octokit = githubAppOctokit()
  if (!octokit) return
  const oldest = now - DELIVERY_LOOKBACK_MS
  const read = await readDeliveries(octokit, Math.max(oldest, readUntil - DELIVERY_OVERLAP_MS))
  noteDeliveries(read)
  const known = new Map([...undelivered, ...read].map((delivery) => [delivery.id, delivery]))
  const recent = [...known.values()].filter(({ deliveredAt }) => deliveredAt >= oldest)
  readUntil = now
  undelivered = lostEvents(recent).flatMap(({ attempts }) => attempts)
  for (const delivery of dueRedeliveries(undelivered, now)) await redeliver(octokit, delivery)
}
