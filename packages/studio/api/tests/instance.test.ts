import { beforeEach, describe, expect, test } from 'bun:test'
import { fakeService, signedInAs } from './support/service'

const renames: { userId: string; name: string }[] = []
const limitsSaved: { userId: string; limits: unknown }[] = []
let sessionUser: { id: string } | null = null

await fakeService({
  auth: signedInAs(() => sessionUser),
  getInstanceSettings: async () => ({ name: 'CodeWhiskers', updatedAt: null }),
  hasInstanceAccess: async (userId: string) => userId !== 'stranger',
  updateInstanceSettings: async (userId: string, input: { name: string }) => {
    renames.push({ userId, name: input.name })
    return { name: input.name, updatedAt: new Date('2026-10-05T00:00:00Z') }
  },
  updateLimits: async (userId: string, limits: unknown) => {
    limitsSaved.push({ userId, limits })
    return { limits, updatedAt: new Date('2026-10-05T00:00:00Z') }
  },
  getReviewerSettings: async () => ({ model: 'claude-sonnet-5-6' }),
  getStudioStorage: async () => ({ databaseBytes: 1 }),
  probeWhiskers: async () => ({
    status: 'unreachable',
    latencyMs: null,
    checkedAt: new Date('2026-10-05T00:00:00Z'),
    release: null,
  }),
})

const { instanceRoutes } = await import('../src/routes/instance')

const request = (method: string, path = '', body?: unknown) =>
  instanceRoutes.handle(
    new Request(`http://studio.test/instance${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    }),
  )

beforeEach(() => {
  renames.length = 0
  limitsSaved.length = 0
  sessionUser = { id: 'u1' }
})

describe('GET /instance', () => {
  test('needs a session', async () => {
    sessionUser = null
    expect((await request('GET')).status).toBe(401)
  })

  test('answers the name with the env-driven values beside it', async () => {
    const body = await (await request('GET')).json()
    expect(body.name).toBe('CodeWhiskers')
    expect(typeof body.baseUrl).toBe('string')
    expect(body.githubApp.installUrl).toContain('/installations/new')
  })
})

describe('PATCH /instance', () => {
  test('needs a session', async () => {
    sessionUser = null
    expect((await request('PATCH', '', { name: 'Netko' })).status).toBe(401)
    expect(renames).toEqual([])
  })

  test('refuses someone without access to the instance', async () => {
    sessionUser = { id: 'stranger' }
    expect((await request('PATCH', '', { name: 'Netko' })).status).toBe(403)
    expect(renames).toEqual([])
  })

  test('validates with the domain schema before saving', async () => {
    expect((await request('PATCH', '', { name: '   ' })).status).toBe(422)
    expect((await request('PATCH', '', { name: 'x'.repeat(61) })).status).toBe(422)
    expect(renames).toEqual([])
  })

  test('saves the trimmed name as the caller', async () => {
    const response = await request('PATCH', '', { name: '  Netko  ' })
    expect(response.status).toBe(200)
    expect(renames).toEqual([{ userId: 'u1', name: 'Netko' }])
    expect((await response.json()).name).toBe('Netko')
  })
})

describe('PATCH /instance/limits', () => {
  const limits = {
    maxConcurrentReviews: 5,
    errorRetentionDays: 365,
    telemetryRetentionDays: null,
    ingestErrorsPerMinute: 1_200,
    ingestTelemetryPerMinute: null,
  }

  test('a member sets them, and clears one with null', async () => {
    expect((await request('PATCH', '/limits', limits)).status).toBe(200)
    expect(limitsSaved).toEqual([{ userId: 'u1', limits }])
  })

  test('a tab from before the last two may leave them out', async () => {
    const { ingestErrorsPerMinute: _, ingestTelemetryPerMinute: __, ...known } = limits
    expect((await request('PATCH', '/limits', known)).status).toBe(200)
    expect(limitsSaved).toEqual([{ userId: 'u1', limits: known }])
  })

  test('one of them can be set without the others', async () => {
    const limits = { errorRetentionDays: 90 }
    expect((await request('PATCH', '/limits', limits)).status).toBe(200)
    expect(limitsSaved).toEqual([{ userId: 'u1', limits }])
  })

  test.each([
    { maxConcurrentReviews: 0 },
    { maxConcurrentReviews: 21 },
    { errorRetentionDays: 0 },
    { telemetryRetentionDays: 1.5 },
    { errorRetentionDays: '30' },
    { ingestErrorsPerMinute: 0 },
    { ingestTelemetryPerMinute: 10_000_001 },
  ])('refuses %o', async (wrong) => {
    expect((await request('PATCH', '/limits', { ...limits, ...wrong })).status).toBe(422)
    expect(limitsSaved).toEqual([])
  })

  test('refuses someone without access', async () => {
    sessionUser = { id: 'stranger' }
    expect((await request('PATCH', '/limits', limits)).status).toBe(403)
    expect(limitsSaved).toEqual([])
  })
})

describe('GET /instance/health', () => {
  test('passes the worker probe through, session required', async () => {
    expect((await (await request('GET', '/health')).json()).status).toBe('unreachable')
    sessionUser = null
    expect((await request('GET', '/health')).status).toBe(401)
  })
})

describe('what only a member reads', () => {
  test.each([
    '/reviewer/settings',
    '/reviewer',
    '/reviewer/models?provider=openai',
    '/storage',
    '/limits',
  ])('GET %s refuses someone who only signed in', async (path) => {
    sessionUser = { id: 'stranger' }
    expect((await request('GET', path)).status).toBe(403)
  })

  test('a member reads the reviewer settings; a stranger still learns which App to install', async () => {
    expect(await (await request('GET', '/reviewer/settings')).json()).toEqual({
      model: 'claude-sonnet-5-6',
    })
    sessionUser = { id: 'stranger' }
    expect((await request('GET')).status).toBe(200)
  })
})
