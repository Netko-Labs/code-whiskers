import { beforeEach, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { jwks, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { auth } from '../src/auth'

const { authCookies, baseURL, internalAdapter, secret } = await auth.$context
let cookie = ''

const ask = (path: string) =>
  auth.handler(new Request(`${baseURL}${path}`, { headers: { cookie } }))

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'juan', name: 'Juan', email: 'juan@example.com' })
  const { token } = await internalAdapter.createSession('juan')
  const signature = createHmac('sha256', secret).update(token).digest('base64')
  cookie = `${authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`
})

test('reading a session says who it is and signs no token', async () => {
  const answer = await ask('/get-session')
  expect(await answer.json()).toMatchObject({ user: { id: 'juan' } })
  expect(answer.headers.get('set-auth-jwt')).toBeNull()
  expect(answer.headers.get('access-control-expose-headers')).toBeNull()

  await auth.api.getSession({ headers: new Headers({ cookie }) })
  expect(await db.select().from(jwks)).toEqual([])
})

test('who asks for a token still gets one, and the keys that prove it', async () => {
  const token = await ask('/token')
  expect(token.status).toBe(200)
  const body = (await token.json()) as { token: string }
  expect(await auth.api.verifyJWT({ body })).toMatchObject({ payload: { sub: 'juan' } })

  const keys = await ask('/jwks')
  expect(keys.status).toBe(200)
  expect(await keys.json()).toMatchObject({ keys: [{ alg: 'EdDSA' }] })
})
