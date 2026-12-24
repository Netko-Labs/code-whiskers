import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import {
  type ApiKeyCreate,
  organization,
  organizationMember,
  user,
} from '@code-whiskers/studio-domain'
import { emptyTestDatabase } from '@code-whiskers/test-db'

process.env.AUTH_SECRET = 'auth-secret-for-tests'
// First and awaited: everything below opens the database it finds when it is imported.
const { db } = await import('./setup/database')
const { studioEnvConfig } = await import('@code-whiskers/studio-config')
const { auth, createApiKey, revokeApiKey } = await import('@code-whiskers/studio-service')
const { forwardSignedInToWhiskers } = await import('../src')

const METHODS = ['GET', 'POST', 'PATCH', 'DELETE'] as const
type Access = Record<(typeof METHODS)[number], number>
const EVERYTHING: Access = { GET: 200, POST: 200, PATCH: 200, DELETE: 200 }
const READING: Access = { GET: 200, POST: 401, PATCH: 401, DELETE: 401 }
const NOTHING: Access = { GET: 401, POST: 401, PATCH: 401, DELETE: 401 }
/** Known, and in no approved installation: signing in again would change nothing. */
const NO_ACCESS: Access = { GET: 403, POST: 403, PATCH: 403, DELETE: 403 }
const NO_ACCESS_BY_KEY: Access = { ...NOTHING, GET: 403 }

const UNKNOWN_KEY = `cw_${'x'.repeat(32)}`

const { authCookies, internalAdapter, secret } = await auth.$context

let reached: string[] = []
const worker = Bun.serve({
  port: 0,
  fetch(request) {
    reached.push(JSON.stringify([request.method, ...request.headers]))
    return Response.json({ reviews: [] })
  },
})
studioEnvConfig.whiskers.url = worker.url.href
afterAll(() => worker.stop(true))

const cookieOf = (token: string, signedWith = secret) => {
  const signature = createHmac('sha256', signedWith).update(token).digest('base64')
  return {
    cookie: `${authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`,
  }
}
const signedIn = async (userId: string) =>
  cookieOf((await internalAdapter.createSession(userId)).token)
const expired = async (userId: string) => {
  const past = { expiresAt: new Date(Date.now() - 1000) }
  return cookieOf((await internalAdapter.createSession(userId, false, past, true)).token)
}
const forged = async (userId: string) =>
  cookieOf((await internalAdapter.createSession(userId)).token, 'some other secret')

const bearer = (key: string) => ({ authorization: `Bearer ${key}` })
const withKey = async (userId: string, scope: ApiKeyCreate['scope']) =>
  bearer((await createApiKey(userId, { name: 'ci', scope })).key)
const withRevokedKey = async (userId: string) => {
  const { id, key } = await createApiKey(userId, { name: 'ci', scope: 'read' })
  await revokeApiKey(userId, id)
  return bearer(key)
}

const ask = async (headers: Record<string, string>): Promise<Access> => {
  const answers = METHODS.map(async (method) => {
    const url = 'https://whiskers.example/v1/reviews'
    const response = await forwardSignedInToWhiskers(new Request(url, { method, headers }))
    return [method, response.status]
  })
  return Object.fromEntries(await Promise.all(answers))
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  reached = []
  for (const id of ['member', 'stranger']) {
    await db.insert(user).values({ id, name: id, email: `${id}@netko.test` })
  }
  await db
    .insert(organization)
    .values({ installationId: 1, login: 'netko', accountType: 'Organization' })
  await db.insert(organizationMember).values({ installationId: 1, userId: 'member' })
})

describe('who may ask the worker what', () => {
  test.each([
    { caller: 'nobody', headers: async () => ({}), may: NOTHING },
    { caller: 'a member', headers: () => signedIn('member'), may: EVERYTHING },
    { caller: 'someone in no installation', headers: () => signedIn('stranger'), may: NO_ACCESS },
    { caller: 'an expired session', headers: () => expired('member'), may: NOTHING },
    { caller: 'a cookie studio did not sign', headers: () => forged('member'), may: NOTHING },
    { caller: 'a read key', headers: () => withKey('member', 'read'), may: READING },
    { caller: 'an agent key', headers: () => withKey('member', 'loop'), may: READING },
    { caller: 'a revoked key', headers: () => withRevokedKey('member'), may: NOTHING },
    {
      caller: 'the key of a stranger',
      headers: () => withKey('stranger', 'read'),
      may: NO_ACCESS_BY_KEY,
    },
    { caller: 'a key nobody made', headers: async () => bearer(UNKNOWN_KEY), may: NOTHING },
  ])('$caller', async ({ headers, may }) => {
    expect(await ask(await headers())).toEqual(may)
    expect(reached).toHaveLength(METHODS.filter((method) => may[method] === 200).length)
  })

  test('losing the last installation closes the door on a session and a key at once', async () => {
    const [session, key] = [await signedIn('member'), await withKey('member', 'read')]
    expect(await ask(session)).toEqual(EVERYTHING)

    await db.delete(organizationMember)

    expect(await ask(session)).toEqual(NO_ACCESS)
    expect(await ask(key)).toEqual(NO_ACCESS_BY_KEY)
  })

  test("the worker never sees the caller's cookie or key", async () => {
    const [session, key] = [await signedIn('member'), await withKey('member', 'read')]
    await ask({ ...session, 'x-kept': 'yes' })
    await ask({ ...key, 'x-kept': 'yes' })

    expect(reached).toHaveLength(METHODS.length + 1)
    for (const request of reached) {
      expect(request).toContain('x-kept')
      expect(request).not.toContain(session.cookie)
      expect(request).not.toContain(key.authorization)
    }
  })
})
