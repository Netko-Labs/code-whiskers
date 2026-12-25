import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { AlertRuleCreateSchema } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  createAlertRule,
  deleteAlertRule,
  fireAlertRule,
  quietAlertRule,
  resendAlertFiring,
  updateAlertRule,
} from '../src/alerts'
import { settleDeliveries } from '../src/alerts/delivery'
import { realtimeBus } from '../src/realtime'
import {
  addDestination,
  addOrganizations,
  addRule,
  alertAbout,
  NETKO,
  startReceiver,
} from './support'

const receiver = startReceiver()
const noWait = { wait: async () => undefined }
let told: string[][] = []
let stop = () => {}

beforeAll(() => {
  stop = realtimeBus.subscribe((topics) => told.push(topics))
})
afterAll(() => {
  stop()
  return receiver.stop()
})

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
  receiver.answerWith()
  told = []
})

/** What the other consoles heard since they were asked last. */
function heard(): string[][] {
  const topics = told
  told = []
  return topics
}

describe('every other open console hears', () => {
  test('that a rule was made, changed, muted and deleted, by somebody who may', async () => {
    const rule = AlertRuleCreateSchema.parse({
      installationId: NETKO,
      name: 'Checkout',
      triggers: ['new_issue'],
    })
    const made = await createAlertRule('juan', rule)
    if (typeof made === 'string') throw new Error(made)
    expect(heard()).toEqual([['alerts']])
    for (const change of [{ name: 'Checkout errors' }, { isMuted: true }]) {
      await updateAlertRule('juan', made.id, change)
      expect(heard()).toEqual([['alerts']])
    }
    expect(await deleteAlertRule('ana', made.id)).toBe(false)
    expect(heard()).toEqual([])
    await deleteAlertRule('juan', made.id)
    expect(heard()).toEqual([['alerts']])
  })

  test('that an alert fired, and that it is sent again, both before anybody answered', async () => {
    await addDestination('ops')
    const rule = await addRule()
    const first = Promise.withResolvers<Response>()
    const second = Promise.withResolvers<Response>()
    receiver.answerWith(
      () => first.promise,
      () => second.promise,
    )
    const outcome = await fireAlertRule(rule, alertAbout('i1'), noWait)
    expect(heard()).toEqual([['alerts']])
    first.resolve(new Response('no_service', { status: 404 }))
    await settleDeliveries()
    heard()

    await resendAlertFiring('juan', outcome?.firingId ?? '', noWait)
    expect(heard()).toEqual([['alerts']])
    second.resolve(new Response('ok'))
    await settleDeliveries()
  })

  test('that a rate went quiet, and is over its limit again though nothing is sent for it', async () => {
    await addDestination('ops')
    const rule = await addRule({ triggers: ['error_rate'] })
    const spike = alertAbout('i1', { trigger: 'error_rate' })
    await fireAlertRule(rule, spike, noWait)
    await settleDeliveries()
    heard()
    await quietAlertRule(rule)
    expect(heard()).toEqual([['alerts']])
    expect(await fireAlertRule(rule, spike, noWait)).toMatchObject({ isThrottled: true })
    expect(heard()).toEqual([['alerts']])
  })
})
