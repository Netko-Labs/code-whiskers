import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { alertRule, type RuleProject } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { createDefaultRules, unseenInstallations, welcomeInstallations } from '../src/alerts'
import { decideAndWelcome, saveAndWelcome } from '../src/github/save'
import { seeInstallation } from '../src/mutations'
import {
  addOrganizations,
  allRules,
  connectWhiskers,
  defaultRuleFor,
  eventually,
  NETKO,
} from './support'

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

connectWhiskers()
beforeEach(async () => {
  fetched.mockClear()
  await emptyTestDatabase(db)
  await addOrganizations()
})
afterAll(() => fetched.mockRestore())

describe('an organization connected after its projects were made', () => {
  const paws = { installationId: 3, accountId: 33, login: 'Paws' }
  const known: RuleProject[] = [
    { projectId: 'p1', name: 'shop', repository: 'paws/shop' },
    { projectId: 'p2', name: 'site', repository: 'netko/site' },
    { projectId: 'p3', name: 'lab', repository: null },
  ]
  const sync = (installationId = paws.installationId) =>
    saveAndWelcome('juan', {
      organizations: [
        { installationId: NETKO, accountId: 11, login: 'Netko', accountType: 'Organization' },
        { ...paws, installationId, accountType: 'Organization' },
      ],
      repositories: [],
      installed: [],
      unreadInstallationIds: [],
    })
  const letIn = (installationId = paws.installationId) =>
    decideAndWelcome('juan', installationId, true)
  const disconnect = () => decideAndWelcome('juan', paws.installationId, false)
  const madeAt = (project: RuleProject, daysAgo: number): RuleProject => ({
    ...project,
    createdAt: new Date(Date.now() - daysAgo * 86_400_000),
  })
  /** Nobody waits for whiskers, so the test looks until the rules are there. */
  const rulesOnceThere = (count: number) =>
    eventually(async () => {
      const rules = await allRules()
      expect(rules).toHaveLength(count)
      return rules
    })
  /** The answers to a welcome's question: a sync asks whiskers for more than its projects. */
  const projectReads = () =>
    fetched.mock.calls.flatMap(([url], call) =>
      new URL(String(url)).pathname === '/internal/alerts/projects'
        ? [fetched.mock.results[call]?.value]
        : [],
    )
  const expectNobodyAsked = async () => {
    // Welcomes read in turn: by the time this one answers, any before it would have asked.
    await welcomeInstallations([{ installationId: 99 }])
    expect(projectReads()).toBeEmpty()
  }

  test('gets the rules it missed once it is let in; nothing later brings back deleted ones', async () => {
    whiskersKnows(known)
    expect(await sync()).toMatchObject({ waiting: ['Paws'] })
    await expectNobodyAsked()
    await letIn()
    expect(await rulesOnceThere(2)).toEqual([
      defaultRuleFor('p1', paws.installationId),
      defaultRuleFor('p3', paws.installationId),
    ])

    await db.delete(alertRule)
    fetched.mockClear()
    await sync()
    expect(await letIn()).toBe('done')
    await expectNobodyAsked()
  })

  test('comes back to the rules of what was made while it was away, not to one it deleted', async () => {
    const shop = madeAt({ projectId: 'p1', name: 'shop', repository: 'paws/shop' }, 1)
    const till = madeAt({ projectId: 'p4', name: 'till', repository: 'paws/till' }, -1)
    whiskersKnows([shop])
    await sync()
    await letIn()
    await rulesOnceThere(1)
    await db.delete(alertRule)
    await disconnect()
    await createDefaultRules(till)
    expect(await allRules()).toEqual([])

    whiskersKnows([shop, till])
    await letIn()
    expect(await rulesOnceThere(1)).toEqual([defaultRuleFor('p4', paws.installationId)])
  })

  test('takes over the rule of a project linked to it while it was away', async () => {
    const shop = madeAt({ projectId: 'p1', name: 'shop', repository: 'netko/shop' }, 1)
    await createDefaultRules(shop)
    whiskersKnows([])
    await sync()
    await letIn()
    await disconnect()
    const linked = { ...shop, repository: 'paws/shop' }
    await createDefaultRules({ ...linked, previousRepository: 'netko/shop' })
    expect(await allRules()).toEqual([defaultRuleFor('p1', NETKO)])

    whiskersKnows([{ ...linked, linkedAt: new Date(Date.now() + 1_000) }])
    await letIn()
    for (let tries = 0; tries < 200; tries += 1) {
      const [rule] = await allRules()
      if (rule?.installationId === paws.installationId) break
      await Bun.sleep(5)
    }
    expect(await allRules()).toEqual([defaultRuleFor('p1', paws.installationId)])
  })

  test('gets a rule for a project that belonged to nobody until then, and says nothing twice', async () => {
    const lab = madeAt({ projectId: 'p3', name: 'lab', repository: null }, 1)
    whiskersKnows([lab])
    await sync()
    await letIn()
    await rulesOnceThere(1)
    await db.delete(alertRule)
    await disconnect()
    const linked = { ...lab, repository: 'paws/lab' }
    await createDefaultRules({ ...linked, previousRepository: null })

    whiskersKnows([{ ...linked, linkedAt: new Date(Date.now() + 1_000) }])
    await letIn()
    expect(await rulesOnceThere(1)).toEqual([defaultRuleFor('p3', paws.installationId)])
  })

  test('reinstalled while disconnected, keeps what people made of its rules', async () => {
    const again = 4
    const shop = madeAt({ projectId: 'p1', name: 'shop', repository: 'paws/shop' }, 1)
    whiskersKnows([shop])
    await sync()
    await letIn()
    await rulesOnceThere(1)
    await db.update(alertRule).set({ name: 'Only the loud ones', minLevel: 'fatal' })
    await disconnect()
    await seeInstallation({
      installationId: again,
      account: { id: paws.accountId, login: paws.login, avatarUrl: null, type: 'Organization' },
      installedBy: null,
    })
    const { length: before } = projectReads()
    await letIn(again)
    await eventually(() => expect(projectReads().length).toBeGreaterThan(before))
    await Promise.all(projectReads())
    await sync(again)
    expect(await db.select().from(alertRule)).toMatchObject([
      { installationId: again, name: 'Only the loud ones', minLevel: 'fatal', state: 'waiting' },
    ])
  })

  test('a reinstall is the same organization, a stranger with its name is not', async () => {
    whiskersKnows([])
    await sync()
    await letIn()
    expect(await unseenInstallations([{ ...paws, installationId: 4 }])).toEqual([])
    expect(await unseenInstallations([{ ...paws, installationId: 5, accountId: 55 }])).toHaveLength(
      1,
    )
  })

  test('waits for whiskers to come back, and not for one it has no token for', async () => {
    whiskersKnows(503, 503, known)
    const waits: number[] = []
    const options = { wait: async (ms: number) => waits.push(ms) }
    expect(await welcomeInstallations([{ installationId: NETKO }], options)).toBe(2)
    expect(waits).toEqual([5_000, 30_000])

    studioEnvConfig.whiskers.internalToken = ''
    expect(await welcomeInstallations([{ installationId: NETKO }], options)).toBe(0)
    expect(waits).toHaveLength(2)
  })

  test('one that GitHub names but studio did not connect gets none, and costs nobody theirs', async () => {
    whiskersKnows(known)
    const stranger = { installationId: 99 }
    expect(await welcomeInstallations([stranger, { installationId: NETKO }])).toBe(2)
    expect((await allRules()).every(({ installationId }) => installationId === NETKO)).toBe(true)
  })
})
