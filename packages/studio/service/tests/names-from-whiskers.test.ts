import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import {
  AccountNamesBodySchema,
  alertFiring,
  memoryNote,
  repository,
  savedQuery,
  triageState,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { asc, eq, sql } from 'drizzle-orm'
import { PgDatabase } from 'drizzle-orm/pg-core'
import { getEvaluableRules } from '../src/alerts'
import { decideInstallation, saveGithubSnapshot, takeNames } from '../src/mutations'
import { realtimeBus, SYNC_TOPICS } from '../src/realtime'
import { getSavedQueries } from '../src/saved-queries'
import { addRule } from './support'
import { NETKO, PERSONAL, signsIn } from './support/installed'

const [API, WEB] = [10, 11]
const PULL = { itemKind: 'review' as const, itemRef: '#12' }

let told: string[][] = []
let stop = () => {}

/** What the worker says GitHub calls netko's repositories now. */
const netko = (repositories: Record<number, string>, login = NETKO.login) => ({
  id: NETKO.accountId,
  login,
  repositories: Object.entries(repositories).map(([id, name]) => ({ id: Number(id), name })),
})
const slugs = async () =>
  (await db.select().from(repository).orderBy(asc(repository.id))).map(
    ({ id, installationId, owner, name }) => `${id} ${owner}/${name} on ${installationId}`,
  )
const save = (name: string, params: Record<string, unknown>) =>
  db.insert(savedQuery).values({ userId: 'juan', name, section: 'issues', params })
const views = async () =>
  Object.fromEntries((await getSavedQueries('juan')).map(({ name, params }) => [name, params]))
const decidedUnder = async () =>
  (await db.select().from(triageState).orderBy(asc(triageState.note))).map(
    ({ note, scope }) => `${note} is ${scope}`,
  )

beforeEach(async () => {
  await emptyTestDatabase(db)
  await signsIn('juan', NETKO, PERSONAL)
  await decideInstallation('juan', PERSONAL.id, true)
  await db.delete(repository)
  await db.insert(repository).values([
    { id: API, installationId: NETKO.id, owner: 'netko', name: 'api', isWatched: false },
    { id: WEB, installationId: NETKO.id, owner: 'netko', name: 'web' },
  ])
  await db.insert(triageState).values([
    { scope: 'netko/api', ...PULL, status: 'snoozed', note: 'api' },
    { scope: 'netko/web', ...PULL, status: 'snoozed', note: 'web' },
  ])
  told = []
  stop = realtimeBus.subscribe((topics) => told.push(topics))
})
afterEach(() => stop())

describe('a name the worker heard of first', () => {
  test('goes to the repository with that id, and what is set up and decided there stays', async () => {
    await takeNames([netko({ [API]: 'gateway', [WEB]: 'web' })])
    expect(await slugs()).toEqual(['10 netko/gateway on 1', '11 netko/web on 1'])
    const [api] = await db.select().from(repository).where(eq(repository.id, API))
    expect(api?.isWatched).toBe(false)
    expect(await decidedUnder()).toEqual(['api is netko/gateway', 'web is netko/web'])
    expect(told).toEqual([SYNC_TOPICS])
  })

  test('is no news when it is said again', async () => {
    await takeNames([netko({ [API]: 'gateway', [WEB]: 'web' })])
    await takeNames([netko({ [API]: 'gateway', [WEB]: 'web' })])
    expect(told).toHaveLength(1)
  })

  test('may be the one another repository gave up at the same time', async () => {
    await save('of api', { scope: 'netko/api' })
    await save('of web', { scope: 'netko/web' })
    await takeNames([netko({ [API]: 'web', [WEB]: 'api' })])
    expect(await slugs()).toEqual(['10 netko/web on 1', '11 netko/api on 1'])
    expect(await decidedUnder()).toEqual(['api is netko/web', 'web is netko/api'])
    expect(await views()).toEqual({
      'of api': { scope: 'netko/web' },
      'of web': { scope: 'netko/api' },
    })
  })

  test('of an account is the one its rules go by from then on', async () => {
    const ruleId = await addRule()
    const url = 'https://github.com/netko/web/pull/12'
    const sent = { ruleId, installationId: NETKO.id, title: 'Needs changes', text: '', url }
    await db.insert(alertFiring).values({ ...sent, status: 'delivered' })
    await takeNames([netko({ [API]: 'api', [WEB]: 'web' }, 'netko-labs')])
    expect(await slugs()).toEqual(['10 netko-labs/api on 1', '11 netko-labs/web on 1'])
    expect(await getEvaluableRules()).toMatchObject([
      {
        id: ruleId,
        owner: 'netko-labs',
        ownerId: NETKO.accountId,
        installationId: NETKO.id,
      },
    ])
    const [firing] = await db.select().from(alertFiring)
    expect(firing?.url).toBe('https://github.com/netko-labs/web/pull/12')
  })
})

test('an account with forty repositories takes no more statements than one with two', async () => {
  const statements = spyOn(PgDatabase.prototype, 'execute')
  await takeNames([netko({ [API]: 'api', [WEB]: 'web' }, 'netko-labs')])
  const ofTwo = statements.mock.calls.length
  const more = Array.from({ length: 38 }, (_, at) => ({ id: 100 + at, name: `app-${at}` }))
  const labs = { installationId: NETKO.id, owner: 'netko-labs' }
  await db.insert(repository).values(more.map((one) => ({ ...one, ...labs })))
  const names = Object.fromEntries(more.map(({ id, name }) => [id, name]))

  statements.mockClear()
  await takeNames([netko({ ...names, [API]: 'gateway', [WEB]: 'web' })])
  expect(statements).toHaveBeenCalledTimes(ofTwo)
  statements.mockRestore()
  expect(await slugs()).toContain('137 netko/app-37 on 1')
  expect(await decidedUnder()).toEqual(['api is netko/gateway', 'web is netko/web'])
})

describe('a repository that was given to another account', () => {
  test('is that one’s from then on, with its notes', async () => {
    await db.insert(memoryNote).values({
      installationId: NETKO.id,
      repositoryId: API,
      kind: 'lesson',
      body: 'Rounding was wrong here.',
      source: 'fix',
    })
    await takeNames([
      { ...PERSONAL, id: PERSONAL.accountId, repositories: [{ id: API, name: 'api' }] },
    ])
    expect(await slugs()).toEqual(['10 juan/api on 2', '11 netko/web on 1'])
    expect((await db.select().from(memoryNote))[0]?.installationId).toBe(PERSONAL.id)
  })

  test('that is not connected here is left for the sync to drop', async () => {
    await takeNames([{ id: 77, login: 'initech', repositories: [{ id: API, name: 'api' }] }])
    expect(await slugs()).toEqual(['10 netko/api on 1', '11 netko/web on 1'])
    expect(told).toEqual([])
  })

  describe('and whose row went when it left the one before', () => {
    const { accountId, login } = PERSONAL
    const says = (was: string) =>
      takeNames([{ id: accountId, login, repositories: [{ id: API, name: 'api', was }] }])
    beforeEach(async () => {
      await save('of api', { scope: 'netko/api', org: 'netko' })
      await db.delete(repository).where(eq(repository.id, API))
    })

    test('finds its decisions and saved queries there, before a sync brings it or after', async () => {
      await says('netko/api')
      expect(await decidedUnder()).toEqual(['api is juan/api', 'web is netko/web'])
      expect(await views()).toEqual({ 'of api': { scope: 'juan/api', org: 'juan' } })
      expect(await slugs()).toEqual(['11 netko/web on 1'])
      expect(told).toEqual([SYNC_TOPICS])

      const row = { id: API, installationId: PERSONAL.id, owner: login, name: 'api' }
      await db.insert(repository).values(row)
      await db.update(triageState).set({ scope: 'netko/api' }).where(eq(triageState.note, 'api'))
      await says('netko/api')
      expect(await decidedUnder()).toEqual(['api is juan/api', 'web is netko/web'])
    })

    test('leaves those of another repository that has the name now', async () => {
      const row = { id: 12, installationId: NETKO.id, owner: 'netko', name: 'api' }
      await db.insert(repository).values(row)
      await says('netko/api')
      expect(await decidedUnder()).toEqual(['api is netko/api', 'web is netko/web'])
      expect(told).toEqual([])
    })
  })
})

test('the worker may ask with no name at all whether names are taken here', async () => {
  await takeNames([])
  expect(AccountNamesBodySchema.parse({ accounts: [] })).toEqual({ accounts: [] })
  expect(told).toEqual([])
})

test('a repository nobody here has seen is not added: who may see it is for a sync to say', async () => {
  await takeNames([netko({ 99: 'secret' })])
  expect(await slugs()).toEqual(['10 netko/api on 1', '11 netko/web on 1'])
  expect(told).toEqual([])
})

describe('saved queries', () => {
  const saved = {
    'a repository': { scope: 'Netko/API', q: 'timeout' },
    'one in its account': { scope: 'netko/api', org: 'netko' },
    'an account': { scope: null, org: 'Netko' },
    'a project': { scope: 'project:3', org: 'juan' },
    'another repository': { scope: 'netko/web', org: null },
  }
  beforeEach(async () => {
    for (const [name, params] of Object.entries(saved)) await save(name, params)
    // Drizzle stores the object as one JSON string; what a statement of our own wrote is an object.
    await db
      .update(savedQuery)
      .set({ params: sql`(${savedQuery.params} #>> '{}')::jsonb` })
      .where(eq(savedQuery.name, 'one in its account'))
  })
  const ways = {
    'the worker says so': (login: string, api: string) =>
      takeNames([netko({ [API]: api, [WEB]: 'web' }, login)]),
    'a sync finds it': async (login: string, api: string) => {
      await saveGithubSnapshot('juan', {
        organizations: [
          { installationId: NETKO.id, accountId: NETKO.accountId, login, accountType: NETKO.type },
        ],
        repositories: [
          { id: API, installationId: NETKO.id, owner: login, name: api },
          { id: WEB, installationId: NETKO.id, owner: login, name: 'web' },
        ],
        installed: [],
        unreadInstallationIds: [],
      })
    },
  }

  test.each(Object.entries(ways))('go along when it was renamed: %s', async (_, rename) => {
    await rename('netko', 'gateway')
    expect(await views()).toEqual({
      ...saved,
      'a repository': { scope: 'netko/gateway', q: 'timeout' },
      'one in its account': { scope: 'netko/gateway', org: 'netko' },
    })
  })

  test.each(Object.entries(ways))('and when its account was: %s', async (_, rename) => {
    await rename('netko-labs', 'api')
    expect(await views()).toEqual({
      ...saved,
      'a repository': { scope: 'netko-labs/api', q: 'timeout' },
      'one in its account': { scope: 'netko-labs/api', org: 'netko-labs' },
      'an account': { scope: null, org: 'netko-labs' },
      'another repository': { scope: 'netko-labs/web', org: null },
    })
  })

  test('look into the account it was given to, or the address would drop it', async () => {
    const { accountId, login } = PERSONAL
    await takeNames([{ id: accountId, login, repositories: [{ id: API, name: 'api' }] }])
    expect(await views()).toEqual({
      ...saved,
      'a repository': { scope: 'juan/api', q: 'timeout' },
      'one in its account': { scope: 'juan/api', org: 'juan' },
    })
  })
})
