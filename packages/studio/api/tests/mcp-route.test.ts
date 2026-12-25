import { expect, mock, test } from 'bun:test'
import type { ToolFaultListener } from '@code-whiskers/studio-service'
import { fakeService } from './support/service'

const fault = new Error('relation "repository" does not exist')
const reported: unknown[][] = []
const keysLookedUp: string[] = []

// Bun keeps a module mock for the rest of the process: spread the real module so later test
// files importing it still find every export.
const realObservability = await import('@code-whiskers/observability/server')
mock.module('@code-whiskers/observability/server', () => ({
  ...realObservability,
  reportError: (...args: unknown[]) => reported.push(args),
}))
await fakeService({
  resolveApiKey: async (key: string) => {
    keysLookedUp.push(key)
    return key === 'cw_live' ? { name: 'laptop', userId: 'u1', scope: 'loop' } : null
  },
  hasInstanceAccess: async () => true,
  handleMcpRequest: async (_request: Request, _caller: unknown, onFault: ToolFaultListener) => {
    onFault(fault, 'get_pr_context')
    return Response.json({ ok: true })
  },
})

const { app } = await import('../src/app')

const send = (method: string, key?: string) =>
  app.handle(
    new Request('http://localhost/api/mcp', {
      method,
      headers: key ? { authorization: `Bearer ${key}` } : {},
    }),
  )
const post = (key?: string) => send('POST', key)

test('a key that was revoked is told apart from one that never came', async () => {
  for (const [key, sentence] of [
    ['cw_revoked', 'was revoked'],
    [undefined, 'Send a CodeWhiskers API key'],
  ] as const) {
    const answer = await post(key)
    expect(answer.status).toBe(401)
    expect(answer.headers.get('www-authenticate')).toBe('Bearer')
    expect(await answer.json()).toEqual({ error: expect.stringContaining(sentence) })
  }
})

test('a tool that breaks is reported with its name and the key holder', async () => {
  expect((await post('cw_revoked')).status).toBe(401)
  expect(reported).toEqual([])
  expect((await post('cw_live')).status).toBe(200)
  expect(reported).toEqual([
    [fault, { path: '/api/mcp', userId: 'u1', tags: { transport: 'mcp', tool: 'get_pr_context' } }],
  ])
})

test.each(['GET', 'DELETE'])(
  '%s opens no stream and ends no session, and says so',
  async (method) => {
    keysLookedUp.length = 0
    const answer = await send(method, 'cw_live')
    expect(answer.status).toBe(405)
    expect(answer.headers.get('allow')).toBe('POST')
    expect(keysLookedUp).toEqual([])
  },
)
