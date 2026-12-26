import { beforeAll, describe, expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import './setup/database'

const { app } = await import('../src')

/** Machines come with a key or a token of their own, which the route or the worker checks. */
const FOR_MACHINES = [
  'POST /api/mcp',
  '* /api/mcp',
  'OPTIONS /api/:projectId/envelope',
  'OPTIONS /api/:projectId/store',
  'POST /api/:projectId/envelope',
  'POST /api/:projectId/store',
  '* /api/:projectId/envelope',
  '* /api/:projectId/store',
  'POST /api/:projectId/deploys',
  '* /api/:projectId/deploys',
]
/**
 * Anybody with a GitHub account signs in, so each of these answers for the caller's own
 * organizations alone. What is about the whole instance asks for `member`.
 */
const FOR_WHOEVER_SIGNED_IN = [
  'GET /api/me',
  'GET /api/me/github',
  'GET /api/orgs',
  'POST /api/orgs/sync',
  'GET /api/instance',
  'GET /api/repositories',
  'PATCH /api/repositories/:id',
  'GET /api/alerts',
  'POST /api/alerts',
  'POST /api/alerts/preview',
  'GET /api/alerts/firings',
  'POST /api/alerts/firings/:id/resend',
  'GET /api/alerts/:id',
  'PATCH /api/alerts/:id',
  'DELETE /api/alerts/:id',
  'GET /api/integrations',
  'POST /api/integrations',
  'PATCH /api/integrations/:id',
  'DELETE /api/integrations/:id',
  'POST /api/integrations/:id/test',
  'GET /api/keys',
  'DELETE /api/keys/:id',
  'GET /api/memory',
  'POST /api/memory',
  'PATCH /api/memory/:id',
  'DELETE /api/memory/:id',
  'GET /api/memory/activity',
  'POST /api/memory/activity/:id/undo',
  'GET /api/saved-queries',
  'PATCH /api/saved-queries/:id',
  'DELETE /api/saved-queries/:id',
  'GET /api/triage',
  'POST /api/triage',
  'POST /api/triage/assign',
  'GET /api/triage/activity',
  'GET /api/triage/activity/recent',
  'GET /api/triage/comments',
  'POST /api/triage/comments',
  'POST /api/triage/issues/delete',
  'POST /api/triage/issues/lifecycle',
]

type Guards = { hooks: { beforeHandle?: unknown[] } }
const nameOf = ({ method, path }: { method: string; path: string }) => `${method} ${path}`
/** A macro adds the one function it has to every route that asks for it. */
const guardOf = (route: Guards) => route.hooks.beforeHandle?.[0]
const guardedLike = (name: string) => {
  const model = app.routes.find((route) => nameOf(route) === name)
  return app.routes.filter((route) => model && guardOf(route) === guardOf(model)).map(nameOf)
}

const isInternal = (name: string) => name.includes(' /api/internal/')

test('a route that asks for no session is one that machines call', () => {
  const open = guardedLike('POST /api/mcp')
  expect(open.filter((name) => !isInternal(name)).sort()).toEqual(FOR_MACHINES.sort())
})

test('a route that a signed-in stranger may call is one of these; any other needs access', () => {
  expect(guardedLike('GET /api/me').sort()).toEqual(FOR_WHOEVER_SIGNED_IN.sort())
  const forMembers = guardedLike('GET /api/members')
  expect(forMembers).toContain('PUT /api/instance/reviewer/credentials')
  expect(forMembers).toContain('POST /api/saved-queries')
  const listed = [...forMembers, ...FOR_WHOEVER_SIGNED_IN, ...FOR_MACHINES]
  const others = app.routes.map(nameOf).filter((name) => !listed.includes(name))
  expect(others.filter((name) => !isInternal(name))).toEqual([])
})

describe('/api/internal answers whiskers alone', () => {
  const internal = app.routes.filter((route) => isInternal(nameOf(route)))
  const ask = (path: string, method: string, authorization?: string) =>
    app.handle(
      new Request(`https://whiskers.example${path.replaceAll(/:\w+/g, '7')}`, {
        method,
        headers: { 'content-type': 'application/json', ...(authorization && { authorization }) },
        body: method === 'GET' ? undefined : '{"not":"read"',
      }),
    )

  beforeAll(() => {
    studioEnvConfig.whiskers.internalToken = 'internal-test-token'
  })

  test('no route under it reads what a caller without the token sent', async () => {
    expect(internal.map(nameOf)).toContain('GET /api/internal/reviewer')
    for (const { method, path } of internal) {
      for (const authorization of [undefined, 'Bearer cw_read_key', 'Basic internal-test-token']) {
        const { status } = await ask(path, method, authorization)
        expect([method, path, status]).toEqual([method, path, 401])
      }
    }
  })

  test('a path spelled to slip past the guard is stopped by it, or is no route', async () => {
    for (const path of ['//api/internal/reviewer', '/api/%69nternal/reviewer', '/api/internal']) {
      expect([401, 404]).toContain((await ask(path, 'GET')).status)
    }
  })

  test('whiskers gets through, and hears what is wrong with what it sent', async () => {
    const answer = await ask('/api/internal/events', 'POST', 'Bearer internal-test-token')
    expect(answer.status).toBe(400)
  })
})
