import { expect, mock, test } from 'bun:test'
import type { ToolFaultListener } from '@code-whiskers/studio-service'

const fault = new Error('relation "repository" does not exist')
const reported: unknown[][] = []

// Bun keeps a module mock for the rest of the process: spread the real module so later test
// files importing it still find every export.
const realObservability = await import('@code-whiskers/observability/server')
mock.module('@code-whiskers/observability/server', () => ({
  ...realObservability,
  reportError: (...args: unknown[]) => reported.push(args),
}))
const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  resolveApiKey: async (key: string) =>
    key === 'cw_live' ? { keyId: 'k', name: 'laptop', userId: 'u1', scope: 'loop' } : null,
  hasInstanceAccess: async () => true,
  handleMcpRequest: async (_request: Request, _caller: unknown, onFault: ToolFaultListener) => {
    onFault(fault, 'get_pr_context')
    return Response.json({ ok: true })
  },
}))

const { app } = await import('../src/app')

const post = (key: string) =>
  app.handle(
    new Request('http://localhost/api/mcp', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}` },
    }),
  )

test('a tool that breaks is reported with its name and the key holder', async () => {
  expect((await post('cw_revoked')).status).toBe(401)
  expect(reported).toEqual([])
  expect((await post('cw_live')).status).toBe(200)
  expect(reported).toEqual([
    [fault, { path: '/api/mcp', userId: 'u1', tags: { transport: 'mcp', tool: 'get_pr_context' } }],
  ])
})
