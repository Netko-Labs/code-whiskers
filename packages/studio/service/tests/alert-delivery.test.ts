import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { alertFiring, integration } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import {
  fireAlertRule,
  forgetIssueFirings,
  getAlertFiringsForUser,
  getAlertRulesForUser,
  quietAlertRule,
  updateAlertRule,
} from '../src/alerts'
import { settleDeliveries } from '../src/alerts/delivery'
import {
  addDestination,
  addOrganizations,
  addRule,
  alertAbout,
  firingsOf,
  MEOW,
  ruleOf,
  startReceiver,
} from './support'

const receiver = startReceiver()
afterAll(() => receiver.stop())

const waits: number[] = []
const noWait = { wait: async (ms: number) => waits.push(ms) }
const status = (code: number, headers?: Record<string, string>) => () =>
  new Response(code === 404 ? 'no_service' : null, { status: code, headers })

/** Fires and waits for the delivery to end, which the caller of a real firing never does. */
async function fire(...args: Parameters<typeof fireAlertRule>) {
  const [id, alert, options] = args
  const outcome = await fireAlertRule(id, alert, { ...noWait, ...options })
  await settleDeliveries()
  return outcome
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
  receiver.received.length = 0
  receiver.answerWith()
  waits.length = 0
})

describe('a firing', () => {
  test('is on record and answered for before anything has arrived', async () => {
    const rule = await addRule()
    await addDestination('ops')
    const answered = Promise.withResolvers<Response>()
    receiver.answerWith(() => answered.promise)

    const outcome = await fireAlertRule(rule, alertAbout('i1'), noWait)
    expect(outcome).toMatchObject({ isThrottled: false })
    const [sending] = await getAlertFiringsForUser('juan', { limit: 10 })
    expect(sending).toMatchObject({ id: outcome?.firingId, status: 'undelivered', isSending: true })
    expect((await ruleOf(rule)).lastFiredAt).not.toBeNull()

    answered.resolve(new Response('ok'))
    await settleDeliveries()
    const [sent] = await getAlertFiringsForUser('juan', { limit: 10 })
    expect(sent).toMatchObject({ status: 'delivered', isSending: false })
    expect(sent?.deliveries).toMatchObject([{ name: 'ops', isDelivered: true, error: null }])
  })

  test('gets through a service that stumbles', async () => {
    const rule = await addRule()
    const ops = await addDestination('ops')
    receiver.answerWith(status(503), status(429, { 'retry-after': '12' }))
    await fire(rule, alertAbout('i1'))

    expect(receiver.received).toHaveLength(3)
    expect(waits).toHaveLength(2)
    const [firing] = await firingsOf(rule)
    expect(firing).toMatchObject({ status: 'delivered' })
    expect(firing?.deliveries).toMatchObject([{ isDelivered: true, attempts: 3, error: null }])
    const [destination] = await db.select().from(integration).where(eq(integration.id, ops))
    expect(destination?.lastError).toBeNull()
    expect(destination?.lastDeliveredAt).not.toBeNull()
  })

  test('says per destination how it went', async () => {
    const rule = await addRule()
    await addDestination('ops')
    await addDestination('gone')
    receiver.answerWith(status(404))
    await fire(rule, alertAbout('i1'))

    const [firing] = await firingsOf(rule)
    expect(firing?.status).toBe('partial')
    const refused = firing?.deliveries.find(({ isDelivered }) => !isDelivered)
    expect(refused).toMatchObject({ error: 'answered 404: no_service', attempts: 1 })
    const [destination] = await db
      .select()
      .from(integration)
      .where(eq(integration.name, refused?.name ?? ''))
    expect(destination?.lastError).toBe('answered 404: no_service')
  })

  test('reaches only the destinations its rule names', async () => {
    const ops = await addDestination('ops')
    await addDestination('noise')
    await fire(await addRule({ notifyAll: false, destinationIds: [ops] }), alertAbout('i1'))
    expect(receiver.received.map(({ path }) => path)).toEqual(['/ops'])
  })

  test('with nowhere to go is still written down', async () => {
    const rule = await addRule()
    await fire(rule, alertAbout('i1'))
    expect(await firingsOf(rule)).toMatchObject([{ status: 'undelivered', deliveries: [] }])
  })

  test('long, blank and unprintable words never stop an alert', async () => {
    const rule = await addRule()
    await addDestination('ops')
    await fire(rule, alertAbout('i1', { title: 'x'.repeat(500), text: `a\0b${'y'.repeat(9_000)}` }))
    await fire(rule, alertAbout('i2', { title: ' ', text: '' }))
    expect(receiver.received).toHaveLength(2)
    const [long, blank] = await db.select().from(alertFiring).orderBy(alertFiring.createdAt)
    expect(long?.title).toHaveLength(200)
    expect(long?.text).toHaveLength(2_000)
    expect(blank).toMatchObject({ title: 'Alert', text: '', status: 'delivered' })
  })

  test('is gone after 90 days, also when its rule has been quiet since', async () => {
    const daysAgo = (days: number) => ({ now: new Date(Date.now() - days * 86_400_000) })
    const quiet = await addRule()
    const theirs = await addRule({ installationId: MEOW })
    await fire(quiet, alertAbout('i1'), daysAgo(91))
    await fire(quiet, alertAbout('i2'), daysAgo(89))
    await fire(theirs, alertAbout('i3'), daysAgo(91))

    await fire(await addRule(), alertAbout('i4'))
    expect(await firingsOf(quiet)).toMatchObject([{ subjectRef: 'i2' }])
    expect(await firingsOf(theirs)).toHaveLength(1)
  })

  test('says nothing more of an issue that is deleted while an attempt waits', async () => {
    await addDestination('ops')
    const rule = await addRule({ triggers: ['new_issue', 'error_rate'] })
    const subject = { kind: 'project', ref: 'p1' }
    const text = 'Over the threshold of 5.\n9 × TypeError: x is null'
    const wait = () => db.transaction((tx) => forgetIssueFirings(tx, 'p1', 'i1'))
    receiver.answerWith(status(503), status(200), status(503))
    await fire(rule, alertAbout('p1', { trigger: 'error_rate', subject, text }), { wait })
    await fire(rule, alertAbout('i1'), { wait })

    const said = receiver.received.map(({ body }) => JSON.stringify(body).includes('x is null'))
    expect(said).toEqual([true, false, true])
    const kept = await firingsOf(rule)
    expect(kept.map((firing) => [firing.text, firing.status])).toEqual([
      ['Over the threshold of 5.', 'delivered'],
    ])
  })

  test('of a muted or deleted rule is nothing', async () => {
    const muted = await addRule({ state: 'muted' })
    expect(await fire(muted, alertAbout('i1'))).toBeNull()
    expect(await fire(crypto.randomUUID(), alertAbout('i1'))).toBeNull()
    expect(await db.$count(alertFiring)).toBe(0)
  })
})

describe('the throttle', () => {
  const at = (minutes: number) => ({ now: new Date(Date.UTC(2026, 4, 1, 10, minutes)) })

  test('a new issue is news once, even when nobody could be told', async () => {
    const rule = await addRule()
    await addDestination('ops')
    receiver.answerWith(status(404))
    await fire(rule, alertAbout('i1'), at(0))
    expect(await fire(rule, alertAbout('i1'), at(59))).toEqual({
      firingId: null,
      isThrottled: true,
    })
    expect(await firingsOf(rule)).toMatchObject([{ status: 'failed' }])
  })

  test('a pull request that waits for a human, or can merge, is news once', async () => {
    for (const trigger of ['needs_human', 'mergeable'] as const) {
      const rule = await addRule({ triggers: [trigger] })
      const alert = alertAbout('r1', { trigger, subject: { kind: 'review', ref: 'r1' } })
      expect(await fire(rule, alert, at(0))).toMatchObject({ isThrottled: false })
      expect(await fire(rule, alert, at(59))).toMatchObject({ isThrottled: true })
    }
  })

  test('a rate repeats after its interval, and stays firing in between', async () => {
    const rule = await addRule({ triggers: ['error_rate'], actionIntervalMinutes: 30 })
    const busy = alertAbout('p1', {
      trigger: 'error_rate',
      subject: { kind: 'project', ref: 'p1' },
    })
    await fire(rule, busy, at(0))
    expect((await ruleOf(rule)).state).toBe('firing')
    await quietAlertRule(rule)
    expect((await ruleOf(rule)).state).toBe('armed')

    expect(await fire(rule, busy, at(10))).toMatchObject({ isThrottled: true })
    expect((await ruleOf(rule)).state).toBe('firing')
    expect(await fire(rule, busy, at(31))).toMatchObject({ isThrottled: false })
  })

  test('a rule that fires and is edited waits for its new condition', async () => {
    const rule = await addRule({ triggers: ['error_rate'] })
    await fire(rule, alertAbout('i1', { trigger: 'error_rate' }), at(0))
    await updateAlertRule('juan', rule, { threshold: 500 })
    expect((await ruleOf(rule)).state).toBe('armed')
  })

  test('an issue that comes back within the interval is told once, whatever the trigger', async () => {
    const triggers = ['new_issue' as const, 'issue_regressed' as const]
    const rule = await addRule({ triggers, actionIntervalMinutes: 30 })
    const isBack = alertAbout('i1', { trigger: 'issue_regressed' })
    await fire(rule, alertAbout('i1'), at(0))
    expect(await fire(rule, isBack, at(10))).toMatchObject({ isThrottled: true })
    expect(await fire(rule, isBack, at(31))).toMatchObject({ isThrottled: false })
  })

  test('two reports of the same thing at once make one alert', async () => {
    const rule = await addRule()
    const outcomes = await Promise.all([
      fireAlertRule(rule, alertAbout('i1'), noWait),
      fireAlertRule(rule, alertAbout('i1'), noWait),
    ])
    expect(outcomes.map((outcome) => outcome?.isThrottled).sort()).toEqual([false, true])
    expect(await firingsOf(rule)).toHaveLength(1)
  })
})

describe('what the console reads about a rule', () => {
  test('whether its last alert got through, and how many places it still reaches', async () => {
    const ops = await addDestination('ops')
    await addDestination('night')
    await addDestination('theirs', MEOW)
    const all = await addRule({ name: 'all' })
    await addRule({ name: 'one', notifyAll: false, destinationIds: [ops] })
    await addRule({ name: 'none', notifyAll: false })
    receiver.answerWith(status(404), status(404))
    await fire(all, alertAbout('i1'), { now: new Date(Date.now() - 60_000) })
    await fire(all, alertAbout('i2', { title: 'The latest' }))

    const rules = await getAlertRulesForUser('juan')
    const read = Object.fromEntries(rules.map((rule) => [rule.name, rule]))
    expect(read.all).toMatchObject({
      destinationCount: 2,
      lastFiring: { title: 'The latest', status: 'delivered', isSending: false },
    })
    expect(read.one).toMatchObject({ destinationCount: 1, lastFiring: null })
    expect(read.none).toMatchObject({ destinationCount: 0 })
  })
})
