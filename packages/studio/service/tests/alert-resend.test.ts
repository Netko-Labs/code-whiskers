import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { alertFiring, alertRule } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import { fireAlertRule, resendAlertFiring } from '../src/alerts'
import { firingsUnderWay, resumeDeliveries, settleDeliveries } from '../src/alerts/delivery'
import {
  addDestination,
  addOrganizations,
  addRule,
  alertAbout,
  firingsOf,
  NETKO,
  startReceiver,
} from './support'

const receiver = startReceiver()
afterAll(() => receiver.stop())

const MINUTE_MS = 60_000
const DELIVERIES_KEY = Symbol.for('code-whiskers.alert-deliveries')
const noWait = { wait: async () => undefined }

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
  receiver.received.length = 0
  receiver.answerWith()
})

describe('sending again', () => {
  const failed = async (rule: string) => {
    receiver.answerWith(() => new Response('no_service', { status: 404 }))
    const outcome = await fireAlertRule(rule, alertAbout('i1'), noWait)
    await settleDeliveries()
    receiver.received.length = 0
    return outcome?.firingId ?? ''
  }
  const resend = async (userId: string, id: string) => {
    const outcome = await resendAlertFiring(userId, id, noWait)
    await settleDeliveries()
    return outcome
  }

  test('goes to the ones it did not reach, and not twice to the rest', async () => {
    const rule = await addRule()
    await addDestination('ops')
    await addDestination('gone')
    const id = await failed(rule)
    expect((await firingsOf(rule))[0]?.status).toBe('partial')

    expect(await resend('juan', id)).toBe('sending')
    expect(receiver.received).toHaveLength(1)
    expect((await firingsOf(rule))[0]).toMatchObject({ status: 'delivered' })
    expect(await resend('juan', id)).toBe('delivered')
  })

  test('is late and not new: the last answer stands until there is another', async () => {
    const rule = await addRule()
    await addDestination('ops')
    const id = await failed(rule)
    const answer = Promise.withResolvers<Response>()
    receiver.answerWith(() => answer.promise)

    expect(await resendAlertFiring('juan', id, noWait)).toBe('sending')
    const [waiting] = await firingsOf(rule)
    expect(waiting?.deliveries).toMatchObject([{ error: 'answered 404: no_service', attempts: 0 }])
    expect(waiting?.deliveries[0]?.pendingSince).toBeString()

    answer.resolve(new Response('ok'))
    await settleDeliveries()
    const [sent] = await firingsOf(rule)
    expect(sent?.deliveries).toMatchObject([{ isDelivered: true, error: null, attempts: 1 }])
  })

  test('uses the address and the rule as they are now', async () => {
    const ops = await addDestination('ops')
    const rule = await addRule({ notifyAll: false, destinationIds: [ops] })
    const id = await failed(rule)
    const night = await addDestination('night')
    await db
      .update(alertRule)
      .set({ destinationIds: [night] })
      .where(eq(alertRule.id, rule))
    expect(await resend('juan', id)).toBe('sending')
    expect(receiver.received.map(({ path }) => path)).toEqual(['/night'])
    const [firing] = await firingsOf(rule)
    expect(firing).toMatchObject({ status: 'delivered', deliveries: [{ name: 'night' }] })
  })

  test('says so when there is nowhere left to send it', async () => {
    const ops = await addDestination('ops')
    const rule = await addRule({ notifyAll: false, destinationIds: [ops] })
    const id = await failed(rule)
    await db.update(alertRule).set({ destinationIds: [] }).where(eq(alertRule.id, rule))
    expect(await resend('juan', id)).toBe('no_destination')
  })

  test('is only for members of the organization', async () => {
    const rule = await addRule()
    await addDestination('ops')
    expect(await resend('ana', await failed(rule))).toBe('missing')
    expect(receiver.received).toHaveLength(0)
  })

  test('leaves what another process is still sending to that process', async () => {
    const [firing] = await firingsOf(await underWay(1))
    expect(await resend('juan', firing?.id ?? '')).toBe('sending')
    expect(receiver.received).toHaveLength(0)
  })
})

/** One destination got it; the other has been waiting since, in a process that is not this one. */
async function underWay(minutesAgo: number) {
  const rule = await addRule()
  const delivery = { kind: 'webhook', error: null, attempts: 1 }
  await db.insert(alertFiring).values({
    ruleId: rule,
    installationId: NETKO,
    title: 'Cut off',
    text: 'x',
    status: 'undelivered',
    deliveries: [
      { ...delivery, integrationId: await addDestination('ops'), name: 'ops', isDelivered: true },
      {
        ...delivery,
        integrationId: await addDestination('night'),
        name: 'night',
        isDelivered: false,
        pendingSince: new Date(Date.now() - minutesAgo * MINUTE_MS).toISOString(),
      },
    ],
  })
  return rule
}

describe('a restart in the middle of a delivery', () => {
  test('the next process sends what was left, and only that', async () => {
    const rule = await underWay(10)
    expect(await resumeDeliveries(Date.now(), noWait)).toBe(1)
    expect(receiver.received.map(({ path }) => path)).toEqual(['/night'])
    expect((await firingsOf(rule))[0]?.status).toBe('delivered')
    expect(await resumeDeliveries(Date.now(), noWait)).toBe(0)
  })

  test('two processes that find it at the same moment send it once', async () => {
    await underWay(10)
    // Each process lists only what it is sending itself, so neither sees the other's run here.
    const runs: Map<string, unknown> = Reflect.get(globalThis, DELIVERIES_KEY)
    const blind = [
      spyOn(runs, 'has').mockReturnValue(false),
      spyOn(runs, 'get').mockReturnValue(undefined),
    ]
    const sweeps = [resumeDeliveries(Date.now(), noWait), resumeDeliveries(Date.now(), noWait)]
    const resumed = await Promise.all(sweeps)
    for (const spy of blind) spy.mockRestore()
    expect(resumed.sort()).toEqual([0, 1])
    expect(receiver.received).toHaveLength(1)
  })

  test('what the old process may still be sending is left to it', async () => {
    await underWay(1)
    expect(await resumeDeliveries(Date.now(), noWait)).toBe(0)
  })

  test('an alert that had nowhere to go is not looked at every minute', async () => {
    const rule = await addRule()
    await fireAlertRule(rule, alertAbout('i1'), noWait)
    expect(await firingsOf(rule)).toMatchObject([{ status: 'undelivered', deliveries: [] }])
    expect(await firingsUnderWay()).toEqual([])
  })

  test('what this process is sending is not sent twice, however long it takes', async () => {
    const rule = await addRule()
    await addDestination('ops')
    const answered = Promise.withResolvers<Response>()
    receiver.answerWith(() => answered.promise)
    await fireAlertRule(rule, alertAbout('i1'), noWait)
    expect(await resumeDeliveries(Date.now() + 60 * MINUTE_MS, noWait)).toBe(0)
    answered.resolve(new Response('ok'))
    await settleDeliveries()
    expect(receiver.received).toHaveLength(1)
  })
})
