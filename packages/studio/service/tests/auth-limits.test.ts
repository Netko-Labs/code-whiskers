import { beforeEach, describe, expect, test } from 'bun:test'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { betterAuth } from 'better-auth'
import { auth } from '../src/auth'

const ORIGIN = 'https://studio.test'
const OFFICE = '203.0.113.7'

/** The limiter sleeps outside production, and a social sign-in needs an app to send people to. */
const limited = betterAuth({
  ...auth.options,
  baseURL: ORIGIN,
  secret: 'a secret only these tests know, long enough',
  socialProviders: { github: { clientId: 'id', clientSecret: 'secret' } },
  rateLimit: { ...auth.options.rateLimit, enabled: true },
})

const readSession = (forwardedFor: string) =>
  limited.handler(
    new Request(`${ORIGIN}/api/auth/get-session`, { headers: { 'x-forwarded-for': forwardedFor } }),
  )

const startSignIn = (forwardedFor: string) =>
  limited.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/social`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: ORIGIN,
        'x-forwarded-for': forwardedFor,
      },
      body: JSON.stringify({ provider: 'github', callbackURL: '/sign-in' }),
    }),
  )

async function burstOf(count: number, ask: () => Promise<Response>) {
  const answers = await Promise.all(Array.from({ length: count }, ask))
  return [...new Set(answers.map(({ status }) => status))]
}

beforeEach(async () => {
  await emptyTestDatabase(db)
})

describe('one office behind one address', () => {
  test('reads its sessions as often as its tabs ask', async () => {
    expect(await burstOf(250, () => readSession(OFFICE))).toEqual([200])
  })

  test('can sign in all at once', async () => {
    expect(await burstOf(40, () => startSignIn(OFFICE))).toEqual([200])
  })
})

test('a proxy in front of the proxy hides every address, and still nobody is locked out', async () => {
  const twoHops = `${OFFICE}, 198.51.100.4`
  expect(await burstOf(250, () => readSession(twoHops))).toEqual([200])
  expect(await burstOf(40, () => startSignIn(twoHops))).toEqual([200])
})

test('a flood of sign-ins is still turned away', async () => {
  expect(await burstOf(400, () => startSignIn('203.0.113.99'))).toContain(429)
})
