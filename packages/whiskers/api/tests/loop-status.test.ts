import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

const TOKEN = 'internal-test-token'
const PR = { owner: 'acme', repo: 'shop.js', prNumber: 41 }
const calls: unknown[][] = []
let refusal: string | null = null
let readiness: object | null = null

// Bun keeps a module mock for the rest of the process: spread the real module so later test
// files importing it still find every export.
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  loopStatus: async (...args: unknown[]) => {
    calls.push(args)
    return { state: 'running' }
  },
  loopReadiness: async () => readiness,
  requestAnotherReview: async (pr: unknown, start: unknown) => {
    calls.push([pr, typeof start])
    return refusal ? { error: refusal } : { state: 'started', message: 'Reviewing abc1234.' }
  },
}))

const { loopRoutes } = await import('../src/routes/internal/loop')

const send = (method: string, path: string, body?: unknown, token = TOKEN) =>
  loopRoutes.handle(
    new Request(`http://whiskers.test/internal/loop/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }),
  )
const statusOf = (query: string, token?: string) =>
  send('GET', `status?${new URLSearchParams(query)}`, undefined, token)

beforeEach(() => {
  whiskersEnvConfig.app.internalToken = TOKEN
  calls.length = 0
  refusal = null
})

describe('GET /internal/loop/status', () => {
  test('reads the pull request and the commit the caller pushed', async () => {
    const response = await statusOf('pr=acme/shop.js#41&sha=abc1234')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ state: 'running' })
    await statusOf('pr=acme/shop.js#41')
    expect(calls).toEqual([
      [PR, 'abc1234'],
      [PR, undefined],
    ])
  })

  test('is refused without the token, and for what is not a pull request or a commit', async () => {
    expect((await statusOf('pr=acme/shop.js#41', 'internal-test-tokeX')).status).toBe(401)
    expect((await statusOf('pr=shop#41')).status).toBe(400)
    const response = await statusOf('pr=acme/shop.js#41&sha=HEAD~1')
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'sha must be a commit' })
    expect(calls).toEqual([])
  })
})

describe('POST /internal/loop/review', () => {
  test('hands the request on and says what became of it', async () => {
    const response = await send('POST', 'review', { pr: 'acme/shop.js#41' })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ state: 'started' })
    expect(calls).toEqual([[PR, 'function']])
  })

  test('a refusal is a 409 with the reason; no token starts nothing', async () => {
    refusal = 'The newest push is being reviewed right now'
    const response = await send('POST', 'review', { pr: 'acme/shop.js#41' })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: refusal })
    calls.length = 0
    expect((await send('POST', 'review', { pr: 'acme/shop.js#41' }, 'nope')).status).toBe(401)
    expect(calls).toEqual([])
  })
})

describe('GET /internal/loop/readiness', () => {
  const ask = () => send('GET', 'readiness?pr=acme/shop.js%2341')

  test('tells a pull request without a review from a GitHub that does not answer', async () => {
    readiness = { isReady: true }
    expect((await ask()).status).toBe(200)
    readiness = null
    expect((await ask()).status).toBe(404)
    readiness = { error: 'GitHub did not say whether it can be merged (Bad Gateway)' }
    const response = await ask()
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual(readiness)
  })
})
