import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { Glob } from 'bun'
import { Route as AuthRoute } from '@/routes/api/auth/$'
import { Route as HealthRoute } from '@/routes/api/health'
import { Route as MonitorRoute } from '@/routes/api/monitor'
import { Route as OtlpRoute } from '@/routes/otlp/$'
import { Route as WorkerRoute } from '@/routes/v1/$'
import { Route as WebhookRoute } from '@/routes/webhooks/$'

type Answers = Record<string, ((context: { request: Request }) => Promise<Response>) | undefined>

test.each([
  ['/webhooks/github', WebhookRoute, 'GitHub delivers its webhooks to /webhooks/github.'],
  ['/otlp/v1/logs', OtlpRoute, 'logs go to /otlp/v1/logs and traces to /otlp/v1/traces.'],
  ['/api/monitor', MonitorRoute, 'the console reports its own errors here.'],
])('%s, tried in a browser, says that it takes a POST', async (path, route, who) => {
  const handlers = route.options.server?.handlers as unknown as Answers | undefined
  const { POST, ...others } = handlers ?? {}
  expect(POST).toBeFunction()
  expect(Object.keys(others)).toEqual(['ANY'])
  const answer = await others.ANY?.({ request: new Request(`https://studio.test${path}`) })
  expect(answer?.status).toBe(405)
  expect(answer?.headers.get('allow')).toBe('POST')
  expect(await answer?.json()).toEqual({ error: `Send a POST: ${who}` })
})

test.each([
  ['/v1/projects/1', WorkerRoute, 'GET, POST, PATCH, DELETE'],
  ['/api/auth/sign-out', AuthRoute, 'GET, POST'],
  ['/api/health', HealthRoute, 'GET'],
])('a method %s has no use for is refused, and with it a script', async (path, route, allow) => {
  const handlers = route.options.server?.handlers as unknown as Answers | undefined
  expect(Object.keys(handlers ?? {})).toEqual([...allow.split(', '), 'ANY'])
  const request = new Request(`https://studio.test${path}`, { method: 'PUT' })
  const answer = await handlers?.ANY?.({ request })
  expect(answer?.status).toBe(405)
  expect(answer?.headers.get('allow')).toBe(allow)
})

test('no address with handlers leaves a method to the router, which says 200 to it', async () => {
  const routes = join(import.meta.dir, '../routes')
  const files = [...new Glob('**/*.ts').scanSync({ cwd: routes })]
  expect(files.length).toBeGreaterThan(5)
  for (const file of files) {
    const { Route } = await import(join(routes, file))
    expect([file, Object.keys(Route.options.server.handlers).at(-1)]).toEqual([file, 'ANY'])
  }
})
