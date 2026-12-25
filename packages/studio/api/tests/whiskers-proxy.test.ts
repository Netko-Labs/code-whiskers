import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { Elysia } from 'elysia'
import { fakeService } from './support/service'

// Bun releases a served Request once the handler returns, so keep what the assertions need.
const received: {
  path: string
  cookie: string | null
  accept: string | null
  authorization?: string | null
}[] = []
let isStudioKnown = true
const whiskers = Bun.serve({
  port: 0,
  fetch(request) {
    const origin = request.headers.get('origin')
    received.push({
      path: new URL(request.url).pathname,
      cookie: request.headers.get('cookie'),
      accept: request.headers.get('accept'),
      ...(request.headers.has('authorization') && {
        authorization: request.headers.get('authorization'),
      }),
    })
    if (!isStudioKnown) return new Response('Unauthorized', { status: 401 })
    const { pathname, searchParams } = new URL(request.url)
    if (searchParams.get('sentry_key') === 'flooding') {
      return Response.json(
        { error: 'over its limit' },
        { status: 429, headers: { 'retry-after': '9', 'x-sentry-rate-limits': '9:error:project' } },
      )
    }
    const isKnown = !pathname.startsWith('/api/') || searchParams.get('sentry_key') === 'live'
    return Response.json(isKnown ? [{ id: 'r1' }] : { error: 'bad sentry_key' }, {
      status: isKnown ? 200 : 401,
      // As the worker answers an origin on its own list.
      headers: origin
        ? { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' }
        : {},
    })
  },
})

let sessionUser: { id: string } | null = null

await fakeService({
  auth: { api: { getSession: async () => (sessionUser ? { user: sessionUser } : null) } },
  verifyApiKey: async (key: string) => ({ cw_live: 'u2', cw_former: 'outsider' })[key] ?? null,
  hasInstanceAccess: async (userId: string) => userId !== 'outsider',
})
studioEnvConfig.whiskers.url = `http://localhost:${whiskers.port}`

const { forwardSignedInToWhiskers, forwardToWhiskers } = await import(
  '../src/shared/whiskers-proxy'
)
const { ingestRoutes } = await import('../src/routes/ingest')
const { originGuard } = await import('../src/shared')

const request = () =>
  new Request('https://whiskers.netko.dev/v1/reviews', {
    headers: { cookie: 'better-auth.session_token=secret', accept: 'application/json' },
  })

beforeEach(() => {
  received.length = 0
  sessionUser = null
  isStudioKnown = true
  studioEnvConfig.whiskers.internalToken = 'internal-token'
})
afterAll(() => whiskers.stop(true))

const bearer = (key: string) =>
  new Request('https://whiskers.netko.dev/v1/reviews', {
    headers: { authorization: `Bearer ${key}` },
  })

describe('forwardSignedInToWhiskers', () => {
  test('a live API key is let through, and the worker gets the token of studio instead', async () => {
    const response = await forwardSignedInToWhiskers(bearer('cw_live'))
    expect(response.status).toBe(200)
    expect(received).toHaveLength(1)
    expect(received[0]?.authorization).toBe('Bearer internal-token')
  })

  test('what a signed-in caller claims to be is replaced too', async () => {
    sessionUser = { id: 'u1' }
    await forwardSignedInToWhiskers(bearer('guessed-internal-token'))
    expect(received[0]?.authorization).toBe('Bearer internal-token')
  })

  test('a path that looks like an address still goes to the worker', async () => {
    sessionUser = { id: 'u1' }
    await forwardSignedInToWhiskers(new Request('https://whiskers.netko.dev//127.0.0.1:1/v1/x'))
    expect(received).toHaveLength(1)
  })

  test('without a token studio sends none, and still not the key of the caller', async () => {
    studioEnvConfig.whiskers.internalToken = ''
    await forwardSignedInToWhiskers(bearer('cw_live'))
    expect(received).toHaveLength(1)
    expect(received[0]?.authorization).toBeUndefined()
  })

  test('a worker that refuses studio is a broken setup, not a bad key', async () => {
    isStudioKnown = false
    const response = await forwardSignedInToWhiskers(bearer('cw_live'))
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({
      error: 'whiskers refused the console: INTERNAL_TOKEN has to be the same in both apps',
    })
  })

  test('signed in is not enough, nor is the key of someone who left: both are told why', async () => {
    sessionUser = { id: 'outsider' }
    for (const refused of [request(), bearer('cw_former')]) {
      const response = await forwardSignedInToWhiskers(refused)
      expect(response.status).toBe(403)
      expect(await response.json()).toMatchObject({ reason: 'no-instance-access' })
    }
    expect(received).toHaveLength(0)
  })

  test('a key cannot write', async () => {
    const response = await forwardSignedInToWhiskers(
      new Request('https://whiskers.netko.dev/v1/projects', {
        method: 'POST',
        headers: { authorization: 'Bearer cw_live', 'content-type': 'application/json' },
        body: '{"name":"x"}',
      }),
    )
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: expect.stringContaining('only reads') })
    expect(received).toHaveLength(0)
  })

  test('a write is taken from the pages of studio, not from those of another origin', async () => {
    sessionUser = { id: 'u1' }
    const { baseUrl } = studioEnvConfig.app
    const answerTo = async (method: string, origin?: string) => {
      const headers = { cookie: 'better-auth.session_token=secret', ...(origin && { origin }) }
      const asked = new Request('https://whiskers.netko.dev/v1/projects', { method, headers })
      return (await forwardSignedInToWhiskers(asked)).status
    }

    for (const method of ['POST', 'PATCH', 'DELETE']) {
      expect(await answerTo(method, 'https://elsewhere.example')).toBe(403)
      expect(await answerTo(method, 'null')).toBe(403)
    }
    expect(received).toHaveLength(0)
    expect(await answerTo('POST', new URL(baseUrl).origin)).toBe(200)
    expect(await answerTo('POST')).toBe(200)
    expect(await answerTo('GET', 'https://elsewhere.example')).toBe(200)
  })

  test('a revoked or unknown key is refused', async () => {
    const response = await forwardSignedInToWhiskers(bearer('cw_dead'))
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: expect.stringContaining('revoked') })
    expect(received).toHaveLength(0)
  })

  test('it is not opened to other origins the way the ingest is', async () => {
    sessionUser = { id: 'u1' }
    const response = await forwardSignedInToWhiskers(request())
    expect(response.headers.has('access-control-allow-origin')).toBe(false)
  })

  test('refuses an anonymous request without touching the worker', async () => {
    const response = await forwardSignedInToWhiskers(request())
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: expect.stringContaining('Bearer cw_') })
    expect(received).toHaveLength(0)
  })

  test('forwards a signed-in request and keeps the session cookie away from the worker', async () => {
    sessionUser = { id: 'u1' }
    const response = await forwardSignedInToWhiskers(request())
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([{ id: 'r1' }])
    expect(received).toHaveLength(1)
    expect(received[0]).toEqual({
      path: '/v1/reviews',
      cookie: null,
      accept: 'application/json',
      authorization: 'Bearer internal-token',
    })
  })
})

describe('forwardToWhiskers', () => {
  const publicly = (path: string, headers: Record<string, string>) =>
    forwardToWhiskers(
      new Request(`https://whiskers.netko.dev${path}`, { method: 'POST', headers, body: '{}' }),
    )

  test('machines keep their own key, never the token of studio', async () => {
    await publicly('/otlp/v1/logs', { authorization: 'Bearer cw_pk_checkout' })
    await publicly('/api/7/deploys', { authorization: 'DSN cw_pk_checkout' })
    await publicly('/webhooks/github', { 'x-hub-signature-256': 'sha256=0' })
    expect(received.map(({ path, authorization }) => [path, authorization])).toEqual([
      ['/otlp/v1/logs', 'Bearer cw_pk_checkout'],
      ['/api/7/deploys', 'DSN cw_pk_checkout'],
      ['/webhooks/github', undefined],
    ])
  })

  test('a machine whose key the worker refuses reads that refusal', async () => {
    isStudioKnown = false
    expect((await publicly('/otlp/v1/logs', { authorization: 'Bearer nope' })).status).toBe(401)
  })
})

describe('browser SDKs on other origins', () => {
  const studio = new Elysia({ prefix: '/api' }).use(originGuard).use(ingestRoutes)
  const call = (path: string, init: RequestInit) =>
    studio.handle(
      new Request(`https://whiskers.netko.dev${path}`, {
        ...init,
        headers: { origin: 'https://shop.example', ...init.headers },
      }),
    )

  test.each(['envelope', 'store'])('the preflight of %s is answered here', async (endpoint) => {
    const response = await call(`/api/42/${endpoint}/`, {
      method: 'OPTIONS',
      headers: {
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-encoding, x-sentry-auth',
      },
    })
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
    expect(response.headers.get('access-control-allow-methods')).toContain('POST')
    expect(response.headers.get('access-control-allow-headers')).toBe('*, authorization')
    expect(received).toHaveLength(0)
  })

  test.each([
    ['live', 200],
    ['dead', 401],
  ])('the page can read the answer to a %s key, without credentials', async (key, status) => {
    const response = await call(`/api/42/envelope/?sentry_key=${key}`, {
      method: 'POST',
      body: '{}',
    })
    expect(response.status).toBe(status)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
    expect(response.headers.has('access-control-allow-credentials')).toBe(false)
    expect(received[0]?.path).toBe('/api/42/envelope/')
  })

  test('the page of a project over its limit can read how long to wait', async () => {
    const response = await call('/api/42/envelope/?sentry_key=flooding', {
      method: 'POST',
      body: '{}',
    })
    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe('9')
    expect(response.headers.get('x-sentry-rate-limits')).toBe('9:error:project')
    expect(response.headers.get('access-control-expose-headers')?.split(', ')).toEqual([
      'retry-after',
      'x-sentry-rate-limits',
    ])
    expect(await response.json()).toEqual({ error: 'over its limit' })
  })

  test('and still when the worker is away', async () => {
    const { url } = studioEnvConfig.whiskers
    studioEnvConfig.whiskers.url = 'http://127.0.0.1:1'
    const response = await call('/api/42/envelope', { method: 'POST', body: '{}' })
    studioEnvConfig.whiskers.url = url
    expect(response.status).toBe(503)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })
})
