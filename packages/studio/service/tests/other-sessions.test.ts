import { expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { auth } from '../src/auth'

const { authCookies, baseURL, internalAdapter, secret } = await auth.$context

async function signIn(userId: string) {
  const { token } = await internalAdapter.createSession(userId)
  const signature = createHmac('sha256', secret).update(token).digest('base64')
  return `${authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`
}

const whoIs = async (cookie: string) =>
  (await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user.id ?? null

test('somebody who lost a laptop ends its session, and neither this one nor anybody else’s', async () => {
  await emptyTestDatabase(db)
  await db
    .insert(user)
    .values(['ana', 'bo'].map((id) => ({ id, name: id, email: `${id}@netko.test` })))
  const [here, laptop, phone, bo] = [
    await signIn('ana'),
    await signIn('ana'),
    await signIn('ana'),
    await signIn('bo'),
  ]

  const answer = await auth.handler(
    new Request(`${baseURL}/revoke-other-sessions`, {
      method: 'POST',
      headers: {
        cookie: here,
        'content-type': 'application/json',
        origin: new URL(baseURL).origin,
      },
      body: '{}',
    }),
  )

  expect(await answer.json()).toEqual({ status: true })
  expect(await Promise.all([here, laptop, phone, bo].map(whoIs))).toEqual(['ana', null, null, 'bo'])
})
