import { expect, test } from 'bun:test'
import { Route as MonitorRoute } from '@/routes/api/monitor'
import { Route as OtlpRoute } from '@/routes/otlp/$'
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
  // Whatever has no handler of its own gets an empty page, and with it a 200.
  expect(Object.keys(others)).toEqual(['ANY'])
  const answer = await others.ANY?.({ request: new Request(`https://studio.test${path}`) })
  expect(answer?.status).toBe(405)
  expect(answer?.headers.get('allow')).toBe('POST')
  expect(await answer?.json()).toEqual({ error: `Send a POST: ${who}` })
})
