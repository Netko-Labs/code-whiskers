import { beforeEach, describe, expect, test } from 'bun:test'
import {
  AlertRuleCreateSchema,
  IssueTransitionBodySchema,
  setting,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  acceptIssueTransition,
  armRulesAwaitingDestination,
  createAlertRule,
  createDefaultRules,
  fireAlertRule,
  getAlertRulesForUser,
  getEvaluableRules,
  updateAlertRule,
} from '../src/alerts'
import { sweepAlerts } from '../src/alerts/sweep'
import {
  addDestination,
  addOrganizations,
  addRule,
  alertAbout,
  allRules,
  defaultRuleFor,
  firingsOf,
  MEOW,
  NETKO,
  ruleOf,
} from './support'

const SHOP = { projectId: 'p1', name: 'shop', repository: 'netko/shop' }

const destinationArrives = async () => {
  await addDestination('ops')
  await armRulesAwaitingDestination(NETKO)
}

const write = () =>
  createAlertRule(
    'juan',
    AlertRuleCreateSchema.parse({
      installationId: NETKO,
      name: 'Back again',
      triggers: ['issue_regressed'],
    }),
  )

const defaultRule = async () => {
  await createDefaultRules(SHOP)
  const [rule] = await getAlertRulesForUser('juan')
  if (!rule) throw new Error('the project got no rule')
  return rule
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
})

describe('a rule with nobody to tell', () => {
  test('waits through every edit, and the first destination arms it', async () => {
    const { id } = await defaultRule()
    expect((await ruleOf(id)).state).toBe('waiting')

    await updateAlertRule('juan', id, { name: 'Only the loud ones', minLevel: 'fatal' })
    await updateAlertRule('juan', id, { environment: null })
    expect(await ruleOf(id)).toMatchObject({ state: 'waiting', name: 'Only the loud ones' })

    await armRulesAwaitingDestination(NETKO)
    expect((await ruleOf(id)).state).toBe('waiting')
    await destinationArrives()
    expect((await ruleOf(id)).state).toBe('armed')
  })

  test('says that it waits when a person saves it, and is armed at once where there is one', async () => {
    expect(await write()).toMatchObject({ isWaiting: true })
    await destinationArrives()
    expect(await write()).toMatchObject({ state: 'armed', isWaiting: false })
  })

  test('is neither checked nor told about anything while it waits', async () => {
    const { id } = await defaultRule()
    expect(await getEvaluableRules()).toEqual([])
    const regression = IssueTransitionBodySchema.parse({
      eventId: 'e1',
      projectId: 'p1',
      issueId: crypto.randomUUID(),
      kind: 'regressed',
      environment: 'production',
    })
    expect(await acceptIssueTransition(regression)).toBe(true)
    expect(await fireAlertRule(id, alertAbout('i1'))).toBeNull()
    expect(await firingsOf(id)).toEqual([])
  })

  test('once muted by a person, no destination arms it', async () => {
    const { id } = await defaultRule()
    await updateAlertRule('juan', id, { isMuted: true })
    await destinationArrives()
    expect((await ruleOf(id)).state).toBe('muted')
  })

  test('unmuted, it waits again until there is a destination', async () => {
    const { id } = await defaultRule()
    await updateAlertRule('juan', id, { isMuted: true })
    await updateAlertRule('juan', id, { isMuted: false })
    expect((await ruleOf(id)).state).toBe('waiting')
    await destinationArrives()
    expect((await ruleOf(id)).state).toBe('armed')
  })

  test('reads as muted to a console from before it had a name', async () => {
    await defaultRule()
    expect(await getAlertRulesForUser('juan')).toMatchObject([{ state: 'muted', isWaiting: true }])
    await destinationArrives()
    expect(await getAlertRulesForUser('juan')).toMatchObject([{ state: 'armed', isWaiting: false }])
  })
})

describe('a rule left waiting beside a destination', () => {
  // The other container of a deploy took the destination, or this one went away in between.
  const leftWaiting = async () => {
    const { id } = await defaultRule()
    await addDestination('ops')
    return id
  }

  test('is armed by the next sweep', async () => {
    const id = await leftWaiting()
    const elsewhere = await addRule({ installationId: MEOW, state: 'waiting' })
    expect((await ruleOf(id)).state).toBe('waiting')
    await sweepAlerts()
    expect((await ruleOf(id)).state).toBe('armed')
    expect((await ruleOf(elsewhere)).state).toBe('waiting')
  })

  test('stays as it is while its account is disconnected', async () => {
    const id = await leftWaiting()
    await db
      .insert(setting)
      .values({ key: 'github.approved_installations', value: [MEOW], updatedBy: 'ana' })
    await sweepAlerts()
    expect((await ruleOf(id)).state).toBe('waiting')
  })
})

describe('a rule that is armed again', () => {
  const anHourAgo = new Date(Date.now() - 60 * 60_000)

  test('watches from then on: what came while it was muted is not told late', async () => {
    await addDestination('ops')
    const id = await addRule({ state: 'muted', lastEvaluatedAt: anHourAgo })
    const pressedAt = Date.now()
    await updateAlertRule('juan', id, { isMuted: false })
    const rule = await ruleOf(id)
    expect(rule.state).toBe('armed')
    expect(rule.lastEvaluatedAt?.getTime()).toBeGreaterThanOrEqual(pressedAt)
  })

  test('without having been muted goes on where it was', async () => {
    await addDestination('ops')
    const id = await addRule({ state: 'firing', lastEvaluatedAt: anHourAgo })
    await updateAlertRule('juan', id, { isMuted: false })
    await updateAlertRule('juan', id, { name: 'Another name' })
    expect((await ruleOf(id)).lastEvaluatedAt).toEqual(anHourAgo)
  })
})

describe('rules saved muted, before waiting had a name', () => {
  test('the untouched ones still wait, and an edit does not end that', async () => {
    const createdAt = new Date('2026-12-01T09:00:00Z')
    const saved = { state: 'muted', createdAt, updatedAt: createdAt } as const
    const untouched = await addRule({ ...saved, defaultFor: 'p1', projectIds: ['p1'] })
    const edited = await addRule(saved)
    await updateAlertRule('juan', edited, { name: 'Checkout' })
    const muted = await addRule({ ...saved, updatedAt: new Date() })

    const rules = await getAlertRulesForUser('juan')
    const waiting = rules.filter((rule) => rule.isWaiting).map(({ id }) => id)
    expect(waiting.sort()).toEqual([untouched, edited].sort())

    await destinationArrives()
    expect((await ruleOf(untouched)).state).toBe('armed')
    expect((await ruleOf(edited)).state).toBe('armed')
    expect((await ruleOf(muted)).state).toBe('muted')
    expect(await allRules()).toContainEqual(defaultRuleFor('p1', NETKO, 'armed'))
  })
})
