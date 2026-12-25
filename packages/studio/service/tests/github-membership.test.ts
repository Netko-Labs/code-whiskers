import { beforeEach, describe, expect, test } from 'bun:test'
import {
  account,
  alertRule,
  integration,
  memoryNote,
  organization,
  organizationMember,
  repository,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import { saveGithubSnapshot } from '../src/mutations'
import type { GithubSnapshot } from '../src/mutations/github/types'
import { getStaleMembers, hasInstanceAccess } from '../src/queries'

const NETKO = {
  installationId: 1,
  accountId: 900,
  login: 'netko',
  accountType: 'Organization' as const,
}
const API = { id: 10, installationId: 1, owner: 'netko', name: 'api' }
const WEB = { id: 11, installationId: 1, owner: 'netko', name: 'web' }

const snapshot = (patch: Partial<GithubSnapshot> = {}): GithubSnapshot => ({
  organizations: [],
  repositories: [],
  installed: [],
  unreadInstallationIds: [],
  ...patch,
})
const WHOLE = snapshot({
  organizations: [NETKO],
  repositories: [API, WEB],
  installed: [{ installationId: 1, repositoryIds: [API.id, WEB.id] }],
})

const addUser = (id: string) =>
  db.insert(user).values({ id, name: id, email: `${id}@netko.test`, githubLogin: id })

async function configure(installationId: number, repositoryId: number) {
  await db.insert(memoryNote).values({
    installationId,
    repositoryId,
    kind: 'rule',
    body: 'Imports go through the barrel.',
    source: 'human',
  })
  await db.insert(alertRule).values({ installationId, name: 'New issues', defaultFor: 'p1' })
  await db.insert(integration).values({
    installationId,
    kind: 'slack',
    name: 'alerts',
    urlEncrypted: 'x',
    urlHost: 'hooks.slack.com',
  })
}

const configurationOf = async (installationId: number) => ({
  notes: await db.$count(memoryNote, eq(memoryNote.installationId, installationId)),
  rules: await db.$count(alertRule, eq(alertRule.installationId, installationId)),
  destinations: await db.$count(integration, eq(integration.installationId, installationId)),
})

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addUser('juan')
  await saveGithubSnapshot('juan', WHOLE)
  await configure(1, API.id)
})

describe('saveGithubSnapshot', () => {
  test('an installation GitHub would not answer for keeps its member and its repositories', async () => {
    await saveGithubSnapshot('juan', snapshot({ unreadInstallationIds: [1] }))
    expect(await hasInstanceAccess('juan')).toBe(true)
    expect(await db.$count(repository)).toBe(2)
  })

  test('a removed member loses access; what the installation holds stays', async () => {
    await saveGithubSnapshot('juan', snapshot())
    expect(await db.$count(organizationMember)).toBe(0)
    expect(await configurationOf(1)).toEqual({ notes: 1, rules: 1, destinations: 1 })
  })

  test('an instance whose last member left does not open up to whoever signs in next', async () => {
    await saveGithubSnapshot('juan', snapshot())
    await addUser('stranger')
    expect(await hasInstanceAccess('stranger')).toBe(false)
  })

  test('a repository goes when its installation lets go of it, not when one member cannot see it', async () => {
    const onlyApi = { organizations: [NETKO], repositories: [API] }
    await saveGithubSnapshot(
      'juan',
      snapshot({
        ...onlyApi,
        installed: [{ installationId: 1, repositoryIds: [API.id, WEB.id] }],
      }),
    )
    expect(await db.$count(repository)).toBe(2)
    await saveGithubSnapshot(
      'juan',
      snapshot({ ...onlyApi, installed: [{ installationId: 1, repositoryIds: [API.id] }] }),
    )
    expect((await db.select().from(repository)).map((r) => r.id)).toEqual([API.id])
  })

  test('what one account lets go of leaves the repositories of another alone', async () => {
    await db.insert(organization).values({ ...NETKO, installationId: 2, accountId: 901 })
    await db.insert(repository).values({ id: 20, installationId: 2, owner: 'lab', name: 'paws' })
    const installed = [{ installationId: 1, repositoryIds: [API.id] }]
    await saveGithubSnapshot('juan', { ...WHOLE, repositories: [API], installed })
    const kept = await db.select().from(repository)
    expect(kept.map(({ id }) => id).sort()).toEqual([API.id, 20])
  })

  test('a reinstall brings the configuration, the members and paused repositories along', async () => {
    await addUser('ana')
    await saveGithubSnapshot('ana', WHOLE)
    await db.update(repository).set({ isWatched: false }).where(eq(repository.id, WEB.id))

    const moved = (row: typeof API) => ({ ...row, installationId: 2 })
    await saveGithubSnapshot(
      'juan',
      snapshot({
        organizations: [{ ...NETKO, installationId: 2, login: 'netko-labs' }],
        repositories: [moved(API), moved(WEB)],
        installed: [{ installationId: 2, repositoryIds: [API.id, WEB.id] }],
      }),
    )

    expect(await configurationOf(2)).toEqual({ notes: 1, rules: 1, destinations: 1 })
    expect((await db.select().from(organization)).map((o) => o.installationId)).toEqual([2])
    expect(await hasInstanceAccess('ana')).toBe(true)
    const [web] = await db.select().from(repository).where(eq(repository.id, WEB.id))
    expect(web).toMatchObject({ installationId: 2, isWatched: false })
  })

  describe('an installation saved before account ids were kept', () => {
    const reinstalled = (repositories: GithubSnapshot['repositories']) =>
      snapshot({ organizations: [{ ...NETKO, installationId: 2 }], repositories })

    beforeEach(async () => {
      await db.update(organization).set({ accountId: null, login: 'Netko' })
    })

    test('is adopted by the reinstall that still holds one of its repositories', async () => {
      await saveGithubSnapshot('juan', reinstalled([{ ...API, installationId: 2 }]))
      expect(await configurationOf(2)).toEqual({ notes: 1, rules: 1, destinations: 1 })
      expect((await db.select().from(organization)).map((o) => o.installationId)).toEqual([2])
    })

    test('is left alone when only the login matches', async () => {
      await saveGithubSnapshot('juan', reinstalled([{ ...API, id: 99, installationId: 2 }]))
      expect(await configurationOf(1)).toEqual({ notes: 1, rules: 1, destinations: 1 })
      expect(await configurationOf(2)).toEqual({ notes: 0, rules: 0, destinations: 0 })
    })
  })

  test('an account that took over the login inherits nothing', async () => {
    await addUser('stranger')
    const taken = { ...NETKO, installationId: 2, accountId: 901 }
    await saveGithubSnapshot('stranger', snapshot({ organizations: [taken] }))
    expect(await configurationOf(1)).toEqual({ notes: 1, rules: 1, destinations: 1 })
    expect(await configurationOf(2)).toEqual({ notes: 0, rules: 0, destinations: 0 })
  })

  test('a default rule the new installation already made wins over the old one', async () => {
    await db.insert(organization).values({ ...NETKO, installationId: 2 })
    await db.insert(alertRule).values({ installationId: 2, name: 'Kept', defaultFor: 'p1' })
    await saveGithubSnapshot('juan', snapshot({ organizations: [{ ...NETKO, installationId: 2 }] }))
    expect((await db.select().from(alertRule)).map((r) => [r.installationId, r.name])).toEqual([
      [2, 'Kept'],
    ])
  })
})

describe('getStaleMembers', () => {
  test('names each person once, by the last time GitHub vouched for them', async () => {
    await db
      .insert(account)
      .values({ id: 'a1', userId: 'juan', providerId: 'github', accountId: '101' })
    const hour = 60 * 60_000
    expect(await getStaleMembers(new Date(Date.now() - hour))).toEqual([])
    expect(await getStaleMembers(new Date(Date.now() + hour))).toEqual([
      { userId: 'juan', githubAccountId: '101' },
    ])
  })

  test('by the GitHub account they signed in with last, when they merged two', async () => {
    const [before, after] = [new Date('2026-12-01'), new Date('2026-12-02')]
    await db.insert(account).values([
      { id: 'a1', userId: 'juan', providerId: 'github', accountId: '101', updatedAt: before },
      { id: 'a2', userId: 'juan', providerId: 'github', accountId: '102', updatedAt: after },
    ])
    expect(await getStaleMembers(new Date(Date.now() + 60_000))).toEqual([
      { userId: 'juan', githubAccountId: '102' },
    ])
  })
})
