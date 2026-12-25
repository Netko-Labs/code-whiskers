import { beforeEach, describe, expect, test } from 'bun:test'
import { alertFiring, alertRule, triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import {
  armRulesAwaitingDestination,
  createDefaultRules,
  getAlertRulesForUser,
  updateAlertRule,
} from '../src/alerts'
import { forgetProject } from '../src/mutations'
import {
  addDestination,
  addOrganizations,
  addRule,
  allRules,
  defaultRuleFor,
  MEOW,
  NETKO,
  ruleOf,
} from './support'

const SHOP = { projectId: 'p1', name: 'shop', repository: 'netko/shop' }

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
})

describe('a new project', () => {
  test('gets one production rule where its repository lives, once', async () => {
    expect(await createDefaultRules(SHOP)).toBe(1)
    expect(await createDefaultRules(SHOP)).toBe(0)
    expect(await allRules()).toEqual([defaultRuleFor('p1', NETKO)])
    const [rule] = await db.select().from(alertRule)
    expect(rule).toMatchObject({
      name: 'shop: new or regressed in production',
      triggers: ['new_issue', 'issue_regressed'],
      environment: 'production',
      notifyAll: true,
    })
  })

  test('without a repository it belongs to every organization', async () => {
    await createDefaultRules({ ...SHOP, repository: null })
    expect(await allRules()).toEqual([defaultRuleFor('p1', NETKO), defaultRuleFor('p1', MEOW)])
  })

  test('the first destination arms what waited for one, not what a human muted', async () => {
    await createDefaultRules(SHOP)
    const edited = await addRule({ state: 'muted' })
    await updateAlertRule('juan', edited, { name: 'Only the loud ones', minLevel: 'fatal' })
    // Older than its mute: made, unmuted and muted within one millisecond, it would count as untouched.
    const createdAt = new Date(Date.now() - 60_000)
    const muted = await addRule({ state: 'muted', createdAt, updatedAt: createdAt })
    await updateAlertRule('juan', muted, { isMuted: false })
    await updateAlertRule('juan', muted, { isMuted: true })
    const waiting = async () =>
      (await getAlertRulesForUser('juan')).filter((rule) => rule.isWaiting).map(({ id }) => id)
    expect(await waiting()).toHaveLength(2)
    expect(await waiting()).not.toContain(muted)

    await armRulesAwaitingDestination(NETKO)
    expect(await waiting()).toHaveLength(2)

    await addDestination('ops')
    await armRulesAwaitingDestination(NETKO)
    expect(await waiting()).toEqual([])
    expect((await ruleOf(edited)).state).toBe('armed')
    expect((await ruleOf(muted)).state).toBe('muted')
    expect(await allRules()).toContainEqual(defaultRuleFor('p1', NETKO, 'armed'))
  })
})

describe('a project linked to another repository', () => {
  const relink = (repository: string | null, previousRepository: string | null) =>
    createDefaultRules({ ...SHOP, repository, previousRepository })

  test('its rule moves to the new owner, with its history and what a human changed', async () => {
    const ops = await addDestination('ops')
    const rule = await addRule({
      projectIds: ['p1'],
      defaultFor: 'p1',
      minLevel: 'fatal',
      notifyAll: false,
      destinationIds: [ops],
    })
    await db.insert(alertFiring).values({
      ruleId: rule,
      installationId: NETKO,
      title: 'Old news',
      text: '',
      status: 'delivered',
    })

    await relink('meow/shop', 'netko/shop')
    expect(await ruleOf(rule)).toMatchObject({
      installationId: MEOW,
      minLevel: 'fatal',
      notifyAll: true,
      destinationIds: [],
      state: 'armed',
    })
    expect(await db.select().from(alertFiring)).toMatchObject([{ installationId: MEOW }])
    expect(await allRules()).toHaveLength(1)
  })

  test('one that waited for a destination arms where there is one already', async () => {
    await createDefaultRules(SHOP)
    await addDestination('theirs', MEOW)
    await relink('meow/shop', 'netko/shop')
    expect(await allRules()).toEqual([defaultRuleFor('p1', MEOW, 'armed')])
  })

  test('one that somebody muted stays muted there', async () => {
    await addDestination('ops')
    await addDestination('theirs', MEOW)
    await createDefaultRules(SHOP)
    const [rule] = await getAlertRulesForUser('juan')
    await updateAlertRule('juan', rule?.id ?? '', { isMuted: true })
    await relink('meow/shop', 'netko/shop')
    expect(await allRules()).toEqual([defaultRuleFor('p1', MEOW, 'muted')])
  })

  test('one that belonged to everyone stays with its owner only', async () => {
    await createDefaultRules({ ...SHOP, repository: null })
    await relink('netko/shop', null)
    expect(await allRules()).toEqual([defaultRuleFor('p1', NETKO)])
  })

  test('an owner that has one already keeps that one, and the others lose theirs', async () => {
    await createDefaultRules({ ...SHOP, repository: null })
    // Studio was away when the project was linked to netko, so meow still holds its own.
    await relink('meow/shop', 'netko/shop')
    expect(await allRules()).toEqual([defaultRuleFor('p1', MEOW)])
  })

  test('a rule its owner deleted does not come back', async () => {
    await createDefaultRules({ ...SHOP, repository: null })
    await db.delete(alertRule).where(eq(alertRule.installationId, NETKO))
    await relink('netko/shop', null)
    expect(await allRules()).toEqual([])
  })

  test('nobody loses their alerts to an owner that is not connected', async () => {
    await createDefaultRules(SHOP)
    await relink('stranger/shop', 'netko/shop')
    expect(await allRules()).toEqual([defaultRuleFor('p1', NETKO)])
    await relink('meow/shop', 'stranger/shop')
    expect(await allRules()).toEqual([defaultRuleFor('p1', MEOW)])
  })

  test('rules people wrote, or widened, stay where they are', async () => {
    await addRule({ projectIds: ['p1'] })
    await addRule({ projectIds: ['p1', 'p2'], defaultFor: 'p1' })
    await relink('meow/shop', 'netko/shop')
    expect(await allRules()).toEqual([
      { installationId: NETKO, projectIds: ['p1', 'p2'], defaultFor: null, state: 'armed' },
      { installationId: NETKO, projectIds: ['p1'], defaultFor: null, state: 'armed' },
      defaultRuleFor('p1', MEOW),
    ])
  })
})

describe('a deleted project', () => {
  test('takes the rules that watched only it, and never widens the others', async () => {
    const onlyIt = await addRule({ projectIds: ['p1'], defaultFor: 'p1' })
    const both = await addRule({ projectIds: ['p1', 'p2'] })
    const every = await addRule({ projectIds: [] })
    const other = await addRule({ projectIds: ['p2'] })
    for (const [ruleId, projectId] of [
      [both, 'p1'],
      [both, 'p2'],
    ] as const) {
      await db
        .insert(alertFiring)
        .values({ ruleId, installationId: NETKO, projectId, title: '', text: '', status: 'failed' })
    }
    await db
      .insert(triageState)
      .values({ scope: 'project:p1', itemKind: 'issue', itemRef: 'i1', status: 'resolved' })

    await forgetProject('p1')
    const left = await db.select().from(alertRule)
    expect(left.map(({ id }) => id).sort()).toEqual([both, every, other].sort())
    expect(left.map(({ id }) => id)).not.toContain(onlyIt)
    expect((await ruleOf(both)).projectIds).toEqual(['p2'])
    expect((await ruleOf(every)).projectIds).toEqual([])
    expect(await db.select().from(alertFiring)).toMatchObject([{ projectId: 'p2' }])
    expect(await db.$count(triageState)).toBe(0)
  })
})
