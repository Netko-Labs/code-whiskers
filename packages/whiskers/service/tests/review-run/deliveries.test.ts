import { beforeEach, describe, expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { githubProblems } from '../../src/github-access'
import {
  DELIVERY_LOOKBACK_MS,
  MAX_REDELIVERIES_PER_PASS,
  REDELIVERY_BACKOFF_MS,
} from '../../src/review/run/constants'
import {
  dueRedeliveries,
  forgetDeliveries,
  lostEvents,
  redeliverLostWebhooks,
} from '../../src/review/run/deliveries'
import type { WebhookDelivery } from '../../src/review/run/types'
import { github, refuse, useFakeWorld } from './support'

const NOW = Date.now()
const MINUTE = 60_000
let lastId = 0

/** One attempt at a push nobody took. */
const attempt = (minutesAgo: number, patch: Partial<WebhookDelivery> = {}): WebhookDelivery => {
  lastId += 1
  return {
    id: lastId,
    guid: `event-${lastId}`,
    event: 'pull_request',
    action: 'synchronize',
    deliveredAt: NOW - minutesAgo * MINUTE,
    statusCode: 502,
    ...patch,
  }
}

describe('an event is lost', () => {
  test('when none of its attempts got through', () => {
    const lost = [attempt(9, { guid: 'lost' }), attempt(3, { guid: 'lost' })]
    const arrived = [502, 200, 502].map((statusCode, i) =>
      attempt(9 - i, { guid: 'ok', statusCode }),
    )
    expect(lostEvents([...arrived, ...lost.toReversed()])).toEqual([
      { attempts: lost, last: lost[1] as WebhookDelivery },
    ])
  })
})

describe('a lost event is asked for again', () => {
  test('after a wait that doubles with every attempt, for as long as GitHub keeps it', () => {
    const tried = (times: number, minutesAgo: number) => {
      const attempts = Array.from({ length: times }, () => attempt(minutesAgo, { guid: 'same' }))
      return dueRedeliveries(attempts, NOW).length === 1
    }
    expect(REDELIVERY_BACKOFF_MS).toBe(MINUTE)
    expect([tried(1, 0.5), tried(1, 1)]).toEqual([false, true])
    expect([tried(4, 7), tried(4, 8)]).toEqual([false, true])
    // Ten attempts in, there is one every eight and a half hours, and no last one.
    expect([tried(10, 511), tried(10, 512)]).toEqual([false, true])
  })

  test('only if something would come of it', () => {
    const worthIt = [
      attempt(5, { action: 'closed' }),
      attempt(5, { action: 'stacked' }),
      attempt(5, { event: 'issue_comment', action: 'created' }),
      attempt(5, { event: 'check_run', action: 'rerequested' }),
      attempt(5, { event: 'merge_group', action: 'checks_requested' }),
      attempt(5, { event: 'installation', action: 'created' }),
    ]
    const noise = [
      attempt(5, { action: 'labeled' }),
      attempt(5, { event: 'check_run', action: 'completed' }),
      attempt(5, { event: 'merge_group', action: 'destroyed' }),
      attempt(5, { event: 'push', action: null }),
    ]
    expect(dueRedeliveries([...noise, ...worthIt], NOW)).toEqual(worthIt)
  })

  test('the oldest first, a few at a time', () => {
    const lost = Array.from({ length: MAX_REDELIVERIES_PER_PASS + 5 }, (_, i) => attempt(100 - i))
    expect(dueRedeliveries(lost.toReversed(), NOW)).toEqual(
      lost.slice(0, MAX_REDELIVERIES_PER_PASS),
    )
  })
})

describe('the loop', () => {
  useFakeWorld()
  beforeEach(forgetDeliveries)

  test('asks GitHub for what never arrived, and for nothing else', async () => {
    const lost = attempt(5)
    const tooOld = attempt(DELIVERY_LOOKBACK_MS / MINUTE + 1)
    github.deliveries = [attempt(1, { statusCode: 200 }), lost, tooOld]
    await redeliverLostWebhooks(NOW)
    expect(github.redelivered).toEqual([Number(lost.id)])

    // GitHub made another attempt out of it. It failed too, so the next one waits longer.
    const second = attempt(-1, { guid: lost.guid })
    github.deliveries = [second, ...github.deliveries]
    await redeliverLostWebhooks(NOW + 2 * MINUTE)
    expect(github.redelivered).toHaveLength(1)
    await redeliverLostWebhooks(NOW + 3 * MINUTE)
    expect(github.redelivered).toEqual([Number(lost.id), Number(second.id)])

    github.deliveries = [attempt(-4, { guid: lost.guid, statusCode: 200 }), ...github.deliveries]
    await redeliverLostWebhooks(NOW + 60 * MINUTE)
    expect(github.redelivered).toHaveLength(2)
  })

  test('outlasts an outage, though every pass reads only what is new', async () => {
    const first = attempt(0)
    const { guid } = first
    github.deliveries = [first]
    for (let minute = 0; minute < 130; minute += 2) {
      const asked = github.redelivered.length
      await redeliverLostWebhooks(NOW + minute * MINUTE)
      if (github.redelivered.length === asked) continue
      github.deliveries = [attempt(-minute, { guid }), ...github.deliveries]
    }
    // After 2, 4, 8, 16, 32, 64 and 128 minutes.
    expect(github.redelivered).toHaveLength(7)

    github.deliveries = [attempt(-130, { guid, statusCode: 200 }), ...github.deliveries]
    await redeliverLostWebhooks(NOW + 280 * MINUTE)
    expect(github.redelivered).toHaveLength(7)
  })

  test('outlives an attempt GitHub refuses to repeat', async () => {
    const [first, second] = [attempt(30), attempt(29)]
    github.deliveries = [second, first]
    refuse(new RegExp(`POST .*/${first.id}/attempts$`), 422)
    await redeliverLostWebhooks(NOW)
    expect(github.redelivered).toEqual([Number(second.id)])
  })

  test('finds what is lost behind pages of what arrived', async () => {
    const lost = attempt(20)
    const arrived = Array.from({ length: 250 }, () => attempt(19, { statusCode: 200 }))
    github.deliveries = [...arrived, lost]
    const pages = () => github.calls.filter((call) => call.endsWith('/app/hook/deliveries')).length
    await redeliverLostWebhooks(NOW)
    expect(github.redelivered).toContain(Number(lost.id))
    expect(pages()).toBe(3)
    // All of them are known now.
    await redeliverLostWebhooks(NOW + 2 * MINUTE)
    expect(pages()).toBe(4)
  })

  test('learns from the list that this worker turns signatures down, and that it stopped', async () => {
    const ping = { event: 'ping', action: null }
    const { webhookSecret } = whiskersEnvConfig.github
    whiskersEnvConfig.github.webhookSecret = 'another'
    github.deliveries = [attempt(-1, { ...ping, statusCode: 401 })]
    await redeliverLostWebhooks(NOW + 2 * MINUTE)
    expect(githubProblems().webhooks).toContain('GITHUB_WEBHOOK_SECRET')

    github.deliveries = [attempt(-3, { ...ping, statusCode: 200 }), ...github.deliveries]
    await redeliverLostWebhooks(NOW + 4 * MINUTE)
    expect(githubProblems().webhooks).toBeNull()
    whiskersEnvConfig.github.webhookSecret = webhookSecret
  })
})
