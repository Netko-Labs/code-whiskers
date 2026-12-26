import { describe, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { account, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { auth } from '../src/auth'

const IN_USE = [
  '/callback/:id',
  '/error',
  '/get-session',
  '/ok',
  '/revoke-other-sessions',
  '/sign-in/social',
  '/sign-out',
]
/** The jwt plugin's own, for a service that would check a signature. */
const SIGNED = ['/jwks', '/token']
/** Its token would have come by mail, and there is no address to send one to. */
const HARMLESS = ['/reset-password/:token']

const { authCookies, baseURL, internalAdapter, secret } = await auth.$context
const closed = auth.options.disabledPaths

test('what better-auth offers is in use here or closed, also after its next version', () => {
  const offered = Object.values(auth.api).flatMap((endpoint) => endpoint.path ?? [])
  expect(offered.sort()).toEqual([...IN_USE, ...SIGNED, ...HARMLESS, ...closed].sort())
})

describe('somebody who is signed in', () => {
  const ask = async (path: string, body: object) => {
    const { token } = await internalAdapter.createSession('ana')
    const signature = createHmac('sha256', secret).update(token).digest('base64')
    const cookie = `${authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`
    const { origin } = new URL(baseURL)
    const headers = { cookie, origin, 'content-type': 'application/json' }
    return await auth.handler(
      new Request(baseURL + path, { method: 'POST', headers, body: JSON.stringify(body) }),
    )
  }

  test('goes by the name and the picture GitHub has', async () => {
    await emptyTestDatabase(db)
    await db.insert(user).values({ id: 'ana', name: 'Ana', email: 'ana@netko.test' })
    const answer = await ask('/update-user', { name: 'Bo', image: 'https://elsewhere.test/i.png' })
    expect(answer.status).toBe(404)
    const [ana] = await db.select({ name: user.name, image: user.image }).from(user)
    expect(ana).toEqual({ name: 'Ana', image: null })
  })

  test('has a GitHub token that only studio reads', async () => {
    await emptyTestDatabase(db)
    await db.insert(user).values({ id: 'ana', name: 'Ana', email: 'ana@netko.test' })
    const accountId = 'account-of-ana'
    await db.insert(account).values({
      id: accountId,
      accountId: '7',
      providerId: 'github',
      userId: 'ana',
      accessToken: 'gho_plain',
    })
    expect((await ask('/get-access-token', { accountId })).status).toBe(404)
    const own = await auth.api.getAccessToken({ body: { accountId, userId: 'ana' } })
    expect(own.accessToken).toBe('gho_plain')
  })
})
