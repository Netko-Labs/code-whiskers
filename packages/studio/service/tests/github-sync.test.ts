import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { account, organization, repository, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { auth } from '../src/auth'
import { syncGithubInstallations } from '../src/github'
import { hasInstanceAccess } from '../src/queries'

const NEW_AVATAR = 'https://avatars.test/new.png'

const fetched = spyOn(globalThis, 'fetch')
const token = spyOn(auth.api, 'getAccessToken')

const personalAccount = (id: number, login: string) => ({
  id: id * 100,
  account: { id, login, type: 'User', avatar_url: NEW_AVATAR },
})

const repositoryOf = (login: string) => ({
  id: 7,
  name: 'site',
  owner: { login },
  private: true,
  language: null,
  default_branch: 'main',
  pushed_at: null,
})

/** The first bytes of an answer whose connection is lost then. */
const brokenOff = () =>
  new Response(
    new ReadableStream({
      start(stream) {
        stream.enqueue(new TextEncoder().encode('{"total_count": 1, "'))
        stream.error(new Error('connection lost'))
      },
    }),
    { headers: { 'content-type': 'application/json' } },
  )

/** GitHub's answers to juan's own token, in its own spelling; `breaksOff` is the path of one lost. */
const githubSays = ({
  name = 'Juan P',
  installations = [],
  breaksOff,
}: {
  name?: string | null
  installations?: ReturnType<typeof personalAccount>[]
  breaksOff?: string
}) =>
  fetched.mockImplementation((async (input: string) => {
    const { pathname } = new URL(input)
    if (pathname === breaksOff) return brokenOff()
    const body =
      pathname === '/user'
        ? { id: 1, login: 'juan', name, avatar_url: NEW_AVATAR }
        : pathname === '/user/installations'
          ? { total_count: installations.length, installations }
          : { total_count: 1, repositories: [repositoryOf(installations[0]?.account.login ?? '')] }
    const response = Response.json(body)
    // Octokit's pagination parses it, and a hand-made response has none.
    return Object.defineProperty(response, 'url', { value: input })
  }) as unknown as typeof fetch)

beforeEach(async () => {
  await emptyTestDatabase(db)
  token.mockResolvedValue({ accessToken: 'gho_test' } as never)
  await db.insert(user).values({ id: 'juan', name: 'Old name', email: 'juan@netko.test' })
  await db
    .insert(account)
    .values({ id: 'a1', userId: 'juan', providerId: 'github', accountId: '1' })
})
afterEach(() => {
  fetched.mockReset()
  token.mockReset()
})
afterAll(() => {
  fetched.mockRestore()
  token.mockRestore()
})

test.each([
  { name: 'Juan P', shown: 'Juan P' },
  { name: null, shown: 'juan' },
])('a sync brings along who someone is on GitHub now ($shown)', async ({ name, shown }) => {
  githubSays({ name })
  await syncGithubInstallations('juan')
  const [row] = await db.select().from(user)
  expect(row).toMatchObject({ name: shown, image: NEW_AVATAR, githubLogin: 'juan' })
})

test('sharing a repository of someone’s personal account is no way in, and drops none of theirs', async () => {
  await db.insert(organization).values({ installationId: 200, login: 'ana', accountType: 'User' })
  await db.insert(repository).values({ id: 8, installationId: 200, owner: 'ana', name: 'notes' })
  githubSays({ installations: [personalAccount(2, 'ana')] })

  expect(await syncGithubInstallations('juan')).toMatchObject({ organizations: 0, waiting: [] })
  expect(await hasInstanceAccess('juan')).toBe(false)
  expect((await db.select().from(repository)).map((row) => row.name)).toEqual(['notes'])
})

test('one’s own personal account is', async () => {
  githubSays({ installations: [personalAccount(1, 'juan')] })
  expect(await syncGithubInstallations('juan')).toMatchObject({ organizations: 1, repositories: 1 })
  expect(await hasInstanceAccess('juan')).toBe(true)
})

describe('a list that breaks off is not an empty one', () => {
  const installations = [personalAccount(1, 'juan')]
  beforeEach(async () => {
    githubSays({ installations })
    await syncGithubInstallations('juan')
  })

  test('nobody loses their way in over it', async () => {
    githubSays({ installations, breaksOff: '/user/installations' })
    await expect(syncGithubInstallations('juan')).rejects.toThrow('could not ask GitHub')
    expect(await hasInstanceAccess('juan')).toBe(true)
  })

  test('nor a repository what was set up on it', async () => {
    await db.update(repository).set({ isAgentMergeAllowed: true })
    githubSays({ installations, breaksOff: '/user/installations/100/repositories' })
    expect(await syncGithubInstallations('juan')).toMatchObject({ organizations: 1 })
    expect(await db.select().from(repository)).toMatchObject([{ isAgentMergeAllowed: true }])
  })
})
