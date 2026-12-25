import { afterAll, describe, expect, mock, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'

// Bun looks for idle connections every four seconds, so a one-second limit has cut by then.
const IDLE_SECONDS = 1
const ANSWER_MS = 5_000

const slowly = async <T>(value: T): Promise<T> => {
  await Bun.sleep(ANSWER_MS)
  return value
}

const whiskers = Bun.serve({
  port: 0,
  idleTimeout: 0,
  fetch: () => slowly(Response.json([{ id: 'r1' }])),
})

// Bun keeps a module mock for the rest of the process: spread the real module so later test
// files importing it still find every export.
const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  auth: {
    api: {
      getSession: async () => ({
        user: { id: 'u1' },
        session: { expiresAt: '2030-01-01T00:00:00.000Z' },
      }),
    },
  },
  hasInstanceAccess: async () => true,
  resolveApiKey: async () => ({ keyId: 'k', name: 'laptop', userId: 'u1', scope: 'loop' }),
  handleMcpRequest: () => slowly(Response.json({ ok: true })),
  testReviewerInWhiskers: () => slowly({ isOk: true }),
  syncGithubInstallations: () => slowly({ organizations: 0, repositories: 0 }),
  getStudioStorage: () => slowly({ databaseBytes: 1 }),
}))
studioEnvConfig.whiskers.url = `http://localhost:${whiskers.port}`

const { app } = await import('../src/app')
const { forwardSignedInToWhiskers } = await import('../src/shared')

const studio = Bun.serve({
  port: 0,
  idleTimeout: IDLE_SECONDS,
  fetch(request, server) {
    // As srvx hands requests over under Nitro, in the built server and in `vite dev`.
    Object.defineProperty(request, 'runtime', { value: { name: 'bun', bun: { server } } })
    return new URL(request.url).pathname.startsWith('/v1/')
      ? forwardSignedInToWhiskers(request)
      : app.handle(request)
  },
})

afterAll(() => Promise.all([studio.stop(true), whiskers.stop(true)]))

const outcomeOf = (method: string, path: string) =>
  fetch(new URL(path, studio.url), { method, headers: { authorization: 'Bearer cw_live' } }).then(
    (response) => response.status,
    () => 'cut',
  )

describe('an answer that takes longer than the idle limit', () => {
  test(
    'arrives on the routes that wait for something else, and is cut on the others',
    async () => {
      const [mcp, reviewerTest, sync, forwarded, plain] = await Promise.all([
        outcomeOf('POST', '/api/mcp'),
        outcomeOf('POST', '/api/instance/reviewer/test'),
        outcomeOf('POST', '/api/orgs/sync'),
        outcomeOf('GET', '/v1/reviews'),
        outcomeOf('GET', '/api/instance/storage'),
      ])
      expect({ mcp, reviewerTest, sync, forwarded }).toEqual({
        mcp: 200,
        reviewerTest: 200,
        sync: 200,
        forwarded: 200,
      })
      expect(plain).toBe('cut')
    },
    ANSWER_MS * 3,
  )
})
