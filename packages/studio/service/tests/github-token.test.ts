import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { account, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import { auth } from '../src/auth'
import { getGithubLogin, type SyncResult, syncGithubInstallations } from '../src/github'

const TOKENS = '/login/oauth/access_token'
const HOUR_MS = 3_600_000
const NOT_SYNCED = 'could not ask GitHub, try again in a moment.'
const SPENT = 'GitHub’s hourly limit for your account is used up, try again in'
const NOTHING: SyncResult = {
  organizations: 0,
  repositories: 0,
  waiting: [],
  skipped: 'no-github-account',
}

const refusedToken = () => Response.json({ message: 'Bad credentials' }, { status: 401 })
const away = () => new Response('unavailable', { status: 503 })
const rateLimited = (seconds: number, remaining = 0) =>
  Response.json(
    { message: 'API rate limit exceeded' },
    {
      status: 403,
      headers: {
        'x-ratelimit-remaining': String(remaining),
        'x-ratelimit-reset': String(Math.floor(Date.now() / 1_000) + seconds),
      },
    },
  )

const fetched = spyOn(globalThis, 'fetch')
/** What GitHub answers, by path; the tokens it was asked with, in turn. */
let answers: Record<string, () => Response>
let shown: (string | null)[] = []

/** better-auth itself, with what is stored about one person. */
const keep = (patch: Partial<typeof account.$inferInsert> = {}) =>
  db.insert(account).values({
    id: 'row-1',
    userId: 'juan',
    providerId: 'github',
    accountId: '1',
    accessToken: 'ghu_old',
    refreshToken: 'ghr_old',
    accessTokenExpiresAt: new Date(Date.now() + HOUR_MS),
    ...patch,
  })
const RAN_OUT = { accessTokenExpiresAt: new Date(Date.now() - HOUR_MS) }

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'juan', name: 'Juan', email: 'juan@netko.test' })
  shown = []
  answers = {
    '/user': () => Response.json({ id: 1, login: 'juan', name: null, avatar_url: '' }),
    '/user/installations': () => Response.json({ total_count: 0, installations: [] }),
  }
  fetched.mockImplementation((async (input: string | URL, init?: RequestInit) => {
    const { pathname } = new URL(input)
    if (pathname !== TOKENS) shown.push(new Headers(init?.headers).get('authorization'))
    const response = answers[pathname]?.() ?? new Response(null, { status: 404 })
    // Octokit's pagination parses it, and a hand-made response has none.
    return Object.defineProperty(response, 'url', { value: String(input) })
  }) as unknown as typeof fetch)
})
afterEach(() => fetched.mockReset())
afterAll(() => fetched.mockRestore())

test('a token that ran out is renewed before GitHub is asked with it', async () => {
  await keep(RAN_OUT)
  answers[TOKENS] = () => Response.json({ access_token: 'ghu_new', expires_in: 28_800 })
  expect(await syncGithubInstallations('juan')).toMatchObject({ organizations: 0, waiting: [] })
  expect(shown).toEqual(['token ghu_new', 'token ghu_new'])
})

// GitHub takes a refresh token once, and better-auth would store the used one over the new one.
test('two tabs that open together renew it once, and both get it', async () => {
  await keep(RAN_OUT)
  let renewals = 0
  answers[TOKENS] = () => {
    renewals += 1
    return Response.json({ access_token: 'ghu_new', refresh_token: 'ghr_new', expires_in: 28_800 })
  }
  const logins = await Promise.all([getGithubLogin('juan'), getGithubLogin('juan')])
  expect(logins).toEqual([{ login: 'juan' }, { login: 'juan' }])
  expect(renewals).toBe(1)
})

// better-auth gives both to one person: GitHub vouches for the same address on each.
test('somebody who merged two GitHub accounts is who they signed in as last', async () => {
  const ago = (ms: number) => ({ updatedAt: new Date(Date.now() - ms) })
  await keep({ id: 'given-up', accountId: '2', accessToken: 'ghu_given_up', ...ago(HOUR_MS) })
  await keep({ id: 'kept', accessToken: 'ghu_kept', ...ago(1_000) })
  expect(await getGithubLogin('juan')).toEqual({ login: 'juan' })
  // What a sign-in does to its row.
  await db.update(account).set({ scope: 'read:user' }).where(eq(account.id, 'given-up'))
  await getGithubLogin('juan')
  expect(shown).toEqual(['token ghu_kept', 'token ghu_given_up'])
})

describe('there is nothing to ask GitHub with', () => {
  test('without an account there', async () => {
    expect(await syncGithubInstallations('juan')).toEqual(NOTHING)
    expect(await getGithubLogin('juan')).toEqual({ login: null })
  })

  test('nor when no token was kept', async () => {
    await keep({ accessToken: null, refreshToken: null })
    expect(await syncGithubInstallations('juan')).toEqual(NOTHING)
    expect(shown).toEqual([])
  })

  test.each([
    ['at once', {}],
    ['also when the token is to be renewed', RAN_OUT],
  ])('nor once somebody took their consent back, %s', async (_when, stored) => {
    await keep(stored)
    // GitHub says no with a 200, and better-auth takes it for an answer.
    answers[TOKENS] = () => Response.json({ error: 'bad_refresh_token' })
    answers['/user'] = refusedToken
    expect(await syncGithubInstallations('juan')).toEqual(NOTHING)
    expect(await getGithubLogin('juan')).toEqual({ login: null })
  })
})

describe('a fault is not an account that is missing', () => {
  const saysSo = async (reason = NOT_SYNCED) => {
    await expect(syncGithubInstallations('juan')).rejects.toThrow(reason)
    await expect(getGithubLogin('juan')).rejects.toThrow(reason)
  }

  test('GitHub is away when the token is to be renewed', async () => {
    await keep(RAN_OUT)
    answers[TOKENS] = away
    await saysSo()
  })

  // Somebody waits for the answer, and GitHub lifts a limit within the hour.
  test('GitHub answers nobody until its limit is lifted', async () => {
    await keep()
    answers['/user'] = () => rateLimited(23 * 60 - 5)
    await saysSo(`${SPENT} 23 minutes.`)
    expect(shown).toHaveLength(2)
  })

  test.each([
    ['that ends in no time', 30, 0, `${SPENT} a minute.`],
    ['that is over by now', -5, 0, NOT_SYNCED],
    ['on many requests at once, which ends sooner than the hour', 23 * 60, 4_000, NOT_SYNCED],
  ])('a limit %s', async (_what, seconds, remaining, reason) => {
    await keep()
    answers['/user'] = () => rateLimited(seconds, remaining)
    await expect(getGithubLogin('juan')).rejects.toThrow(reason)
  })

  test('GitHub is away: it is asked once more, not for as long as a browser waits', async () => {
    await keep()
    answers['/user'] = away
    await expect(getGithubLogin('juan')).rejects.toThrow(NOT_SYNCED)
    expect(shown).toHaveLength(2)
  })

  test('our own database does not hand the token out', async () => {
    await keep()
    const { internalAdapter } = await auth.$context
    const broken = spyOn(internalAdapter, 'findAccounts').mockRejectedValue(new Error('gone'))
    await saysSo().finally(() => broken.mockRestore())
  })

  test('GitHub does not list what they may see', async () => {
    await keep()
    answers['/user/installations'] = () => rateLimited(HOUR_MS / 2_000)
    await expect(syncGithubInstallations('juan')).rejects.toThrow(`${SPENT} 30 minutes.`)
  })
})
