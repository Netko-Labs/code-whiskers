import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { alertFiring, alertRule, type RuleProject, triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq, sql } from 'drizzle-orm'
import {
  type AlertRuleState,
  armRulesAwaitingDestination,
  createDefaultRules,
  getAlertRulesForUser,
  unseenInstallations,
  updateAlertRule,
  welcomeInstallations,
} from '../src/alerts'
import { saveAndWelcome } from '../src/github/save'
import { forgetProject } from '../src/mutations'
import { addDestination, addOrganizations, addRule, MEOW, NETKO, ruleOf } from './support'

const SHOP = { projectId: 'p1', name: 'shop', repository: 'netko/shop' }

const rules = async () =>
  (
    await db
      .select()
      .from(alertRule)
      .orderBy(alertRule.installationId, sql`${alertRule.projectIds}::text`)
  ).map(({ installationId, projectIds, defaultFor, state }) => ({
    installationId,
    projectIds,
    defaultFor,
    state,
  }))
const defaultFor = (
  projectId: string,
  installationId: number,
  state: AlertRuleState = 'muted',
) => ({
  installationId,
  projectIds: [projectId],
  defaultFor: projectId,
  state,
})

const fetched = spyOn(globalThis, 'fetch')
const whiskersKnows = (...answers: (RuleProject[] | number)[]) => {
  let call = 0
  fetched.mockImplementation((async () => {
    const answer = answers[Math.min(call++, answers.length - 1)]
    return typeof answer === 'number'
      ? new Response('down', { status: answer })
      : Response.json(answer)
  }) as unknown as typeof fetch)
}

beforeEach(async () => {
  studioEnvConfig.whiskers.internalToken = 'test-token'
  await emptyTestDatabase(db)
  await addOrganizations()
})
afterAll(() => fetched.mockRestore())

describe('a new project', () => {
  test('gets one production rule where its repository lives, once', async () => {
    expect(await createDefaultRules(SHOP)).toBe(1)
    expect(await createDefaultRules(SHOP)).toBe(0)
    expect(await rules()).toEqual([defaultFor('p1', NETKO)])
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
    expect(await rules()).toEqual([defaultFor('p1', NETKO), defaultFor('p1', MEOW)])
  })

  test('the first destination arms what waited for one, not what a human muted', async () => {
    await createDefaultRules(SHOP)
    const edited = await addRule({ state: 'muted' })
    await updateAlertRule('juan', edited, { name: 'Only the loud ones', minLevel: 'fatal' })
    const muted = await addRule({ state: 'muted' })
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
    expect(await rules()).toContainEqual(defaultFor('p1', NETKO, 'armed'))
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
    expect(await rules()).toHaveLength(1)
  })

  test('one that waited for a destination arms where there is one already', async () => {
    await createDefaultRules(SHOP)
    await addDestination('theirs', MEOW)
    await relink('meow/shop', 'netko/shop')
    expect(await rules()).toEqual([defaultFor('p1', MEOW, 'armed')])
  })

  test('one that belonged to everyone stays with its owner only', async () => {
    await createDefaultRules({ ...SHOP, repository: null })
    await relink('netko/shop', null)
    expect(await rules()).toEqual([defaultFor('p1', NETKO)])
  })

  test('an owner that has one already keeps that one, and the others lose theirs', async () => {
    await createDefaultRules({ ...SHOP, repository: null })
    // Studio was away when the project was linked to netko, so meow still holds its own.
    await relink('meow/shop', 'netko/shop')
    expect(await rules()).toEqual([defaultFor('p1', MEOW)])
  })

  test('a rule its owner deleted does not come back', async () => {
    await createDefaultRules({ ...SHOP, repository: null })
    await db.delete(alertRule).where(eq(alertRule.installationId, NETKO))
    await relink('netko/shop', null)
    expect(await rules()).toEqual([])
  })

  test('nobody loses their alerts to an owner that is not connected', async () => {
    await createDefaultRules(SHOP)
    await relink('stranger/shop', 'netko/shop')
    expect(await rules()).toEqual([defaultFor('p1', NETKO)])
    await relink('meow/shop', 'stranger/shop')
    expect(await rules()).toEqual([defaultFor('p1', MEOW)])
  })

  test('rules people wrote, or widened, stay where they are', async () => {
    await addRule({ projectIds: ['p1'] })
    await addRule({ projectIds: ['p1', 'p2'], defaultFor: 'p1' })
    await relink('meow/shop', 'netko/shop')
    expect(await rules()).toEqual([
      { installationId: NETKO, projectIds: ['p1', 'p2'], defaultFor: null, state: 'armed' },
      { installationId: NETKO, projectIds: ['p1'], defaultFor: null, state: 'armed' },
      defaultFor('p1', MEOW),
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

describe('an organization connected after its projects were made', () => {
  const paws = { installationId: 3, accountId: 33, login: 'Paws' }
  const known: RuleProject[] = [
    { projectId: 'p1', name: 'shop', repository: 'paws/shop' },
    { projectId: 'p2', name: 'site', repository: 'netko/site' },
    { projectId: 'p3', name: 'lab', repository: null },
  ]
  const connect = () =>
    saveAndWelcome('juan', {
      organizations: [{ ...paws, accountType: 'Organization' }],
      repositories: [],
      installed: [],
      unreadInstallationIds: [],
    })
  /** The sync does not wait for whiskers, so the test looks until the rules are there. */
  async function rulesOnceThere(count: number) {
    for (let tries = 0; tries < 200 && (await rules()).length < count; tries += 1) {
      await Bun.sleep(5)
    }
    return await rules()
  }

  test('gets the rules it missed; a later sync does not bring back deleted ones', async () => {
    whiskersKnows(known)
    await connect()
    expect(await rulesOnceThere(2)).toEqual([
      defaultFor('p1', paws.installationId),
      defaultFor('p3', paws.installationId),
    ])

    await db.delete(alertRule)
    fetched.mockClear()
    await connect()
    expect(fetched).not.toHaveBeenCalled()
  })

  test('a reinstall is the same organization, a stranger with its name is not', async () => {
    whiskersKnows([])
    await connect()
    expect(await unseenInstallations([{ ...paws, installationId: 4 }])).toEqual([])
    expect(await unseenInstallations([{ ...paws, installationId: 5, accountId: 55 }])).toHaveLength(
      1,
    )
  })

  test('waits for whiskers to come back', async () => {
    whiskersKnows(503, 503, known)
    const waits: number[] = []
    const options = { wait: async (ms: number) => waits.push(ms) }
    expect(await welcomeInstallations([{ installationId: NETKO }], options)).toBe(2)
    expect(waits).toEqual([5_000, 30_000])
  })

  test('one that GitHub names but studio did not connect gets none, and costs nobody theirs', async () => {
    whiskersKnows(known)
    const stranger = { installationId: 99 }
    expect(await welcomeInstallations([stranger, { installationId: NETKO }])).toBe(2)
    expect((await rules()).every(({ installationId }) => installationId === NETKO)).toBe(true)
  })
})
