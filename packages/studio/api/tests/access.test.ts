import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'

// Config is parsed once per process; another test file may have loaded it first.
studioEnvConfig.whiskers.internalToken = 'internal-test-token'

let sessionUser: { id: string; name: string } | null = null
let isRenewalDue = false
let renewalsSpent = 0
const RENEWED = ['studio.session_token=renewed; Max-Age=604800; Path=/; HttpOnly']
const created: string[] = []
const decisions: unknown[] = []
const told: unknown[] = []

// Bun keeps a module mock for the rest of the process: spread the real module so later test
// files importing it still find every export.
const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  auth: {
    api: {
      getSession: async (asked: { returnHeaders?: true; query?: { disableRefresh?: boolean } }) => {
        const signedIn = sessionUser && {
          user: sessionUser,
          session: { expiresAt: '2030-01-01T00:00:00.000Z' },
        }
        const isRenewed = signedIn && isRenewalDue && !asked.query?.disableRefresh
        if (isRenewed) renewalsSpent += 1
        if (!asked.returnHeaders) return signedIn
        const headers = new Headers()
        if (isRenewed) for (const cookie of RENEWED) headers.append('set-cookie', cookie)
        return { headers, response: signedIn }
      },
    },
  },
  hasInstanceAccess: async (userId: string) => userId !== 'newcomer',
  getViewerStanding: async (userId: string) => ({
    githubLogin: `${userId}-dev`,
    hasAccess: userId !== 'newcomer',
  }),
  resolveApiKey: async (key: string) =>
    key === 'cw_former' ? { keyId: 'k', name: 'ci', userId: 'newcomer', scope: 'loop' } : null,
  getMembers: async () => [],
  getInstallations: async () => [],
  decideAndWelcome: async (userId: string, id: number, isAllowed: boolean) => {
    decisions.push({ userId, id, isAllowed })
    return ({ 404: 'unknown', 409: 'no-standing' } as Record<number, string>)[id] ?? 'done'
  },
  createApiKey: async (userId: string) => {
    created.push(userId)
    return { id: 'k1', key: 'cw_new' }
  },
  syncGithubInstallations: async () => ({ organizations: 0, repositories: 0, waiting: ['acme'] }),
  seeInstallation: async (body: unknown) => {
    told.push(body)
  },
  getInstallationStanding: async (id: number) => ({ isApproved: id === 1, isKnown: id === 1 }),
}))

const { app } = await import('../src/app')

const ask = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  app.handle(
    new Request(`http://studio.test/api${path}`, {
      method,
      headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
  )
const signIn = (id: string) => {
  sessionUser = { id, name: id }
}

beforeEach(() => {
  sessionUser = null
  isRenewalDue = false
  renewalsSpent = 0
  for (const list of [created, decisions, told]) list.length = 0
})

describe('GET /me', () => {
  test('tells a newcomer apart from a member, and both from someone signed out', async () => {
    signIn('newcomer')
    expect(await (await ask('GET', '/me')).json()).toEqual({
      id: 'newcomer',
      name: 'newcomer',
      githubLogin: 'newcomer-dev',
      hasAccess: false,
    })
    signIn('juan')
    expect(await (await ask('GET', '/me')).json()).toMatchObject({ hasAccess: true })
    sessionUser = null
    expect((await ask('GET', '/me')).status).toBe(401)
  })
})

describe('a session that is due for its daily renewal', () => {
  test('is renewed by /me, which hands the browser its new cookie', async () => {
    signIn('juan')
    isRenewalDue = true
    expect((await ask('GET', '/me')).headers.getSetCookie()).toEqual(RENEWED)

    isRenewalDue = false
    expect((await ask('GET', '/me')).headers.getSetCookie()).toEqual([])
  })

  test('is not used up by a read that would drop the cookie', async () => {
    signIn('juan')
    isRenewalDue = true
    await ask('GET', '/installations')
    await ask('GET', '/members')
    expect(renewalsSpent).toBe(0)
  })
})

describe('what takes access', () => {
  test.each([
    ['GET', '/members', undefined],
    ['GET', '/installations', undefined],
    ['PATCH', '/installations/7', { isApproved: true }],
    ['POST', '/keys', { name: 'ci' }],
  ])('%s %s refuses a newcomer and says why', async (method, path, body) => {
    signIn('newcomer')
    const response = await ask(method, path, body)
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ reason: 'no-instance-access' })
    expect([...created, ...decisions]).toEqual([])
    signIn('juan')
    expect((await ask(method, path, body)).status).toBe(200)
  })

  test('an agent whose key outlived its owner’s access is told, before any tool runs', async () => {
    const response = await ask('POST', '/mcp', {}, { authorization: 'Bearer cw_former' })
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ reason: 'no-instance-access' })
    expect((await ask('POST', '/mcp', {}, { authorization: 'Bearer cw_nobody' })).status).toBe(401)
  })

  test('asking GitHub again does not: it is how a newcomer gets in', async () => {
    signIn('newcomer')
    const response = await ask('POST', '/orgs/sync?fresh=1')
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ waiting: ['acme'] })
  })
})

describe('PATCH /installations/:id', () => {
  beforeEach(() => signIn('juan'))

  test('decides as the caller', async () => {
    await ask('PATCH', '/installations/7', { isApproved: false })
    expect(decisions).toEqual([{ userId: 'juan', id: 7, isAllowed: false }])
  })

  test('an installation nobody heard of is not found; the only way in stays', async () => {
    expect((await ask('PATCH', '/installations/404', { isApproved: true })).status).toBe(404)
    const refused = await ask('PATCH', '/installations/409', { isApproved: false })
    expect(refused.status).toBe(409)
    expect((await refused.json()).message).toContain('only way in')
  })
})

describe('what the worker asks and tells', () => {
  const Token = { authorization: 'Bearer internal-test-token' }
  const seen = {
    installationId: 7,
    account: { id: 1, login: 'acme', avatarUrl: null, type: 'Organization' },
    installedBy: 'eve',
  }

  test('may it act on an installation, and here is one you have not heard of', async () => {
    const standing = await ask('GET', '/internal/installation?id=1', undefined, Token)
    expect(await standing.json()).toEqual({ isApproved: true, isKnown: true })
    expect((await ask('POST', '/internal/installations', seen, Token)).status).toBe(200)
    expect(told).toEqual([seen])
  })

  test('only with the token', async () => {
    expect((await ask('GET', '/internal/installation?id=1')).status).toBe(401)
    expect((await ask('POST', '/internal/installations', seen)).status).toBe(401)
    expect(told).toEqual([])
  })
})
