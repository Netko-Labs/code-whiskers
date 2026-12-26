import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { isIgnoredPath } from '@code-whiskers/observability'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { authorized } from '../src/routes/internal/authorized'

type WholeApp = { port: number; routes: { method: string; path: string }[] }

const TOKEN = 'internal-test-token'
const PAGE = 'https://studio.localhost'
const WORKER_LIMIT_MS = 20_000

const started = Promise.withResolvers<WholeApp>()
const worker = Bun.spawn([process.execPath, `${import.meta.dir}/setup/whole-app.ts`], {
  env: {
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    // Nowhere: a request that gets past the guard fails there instead of reading anything.
    DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
    INTERNAL_TOKEN: TOKEN,
    GITHUB_WEBHOOK_SECRET: 'webhook-secret',
    // Deployments still set it, from when the worker answered browsers itself.
    CORS: PAGE,
  },
  ipc: started.resolve,
  stdout: 'ignore',
  stderr: 'inherit',
})
let app: WholeApp

const ask = (method: string, path: string, authorization?: string) =>
  fetch(`http://127.0.0.1:${app.port}${path.replaceAll(/:\w+/g, '7')}`, {
    method,
    headers: { 'content-type': 'application/json', ...(authorization && { authorization }) },
    body: method === 'GET' ? undefined : '{}',
  })
const statusOf = async (...asked: Parameters<typeof ask>) => (await ask(...asked)).status

beforeAll(async () => {
  void worker.exited.then((code) => started.reject(new Error(`the worker ended with ${code}`)))
  app = await started.promise
}, WORKER_LIMIT_MS)
afterAll(() => worker.kill())

describe('/v1 and /internal answer studio alone', () => {
  test('no route under them answers a caller without the token', async () => {
    const routes = app.routes.filter(({ path }) => /^\/(v1|internal)\//.test(path))
    expect(routes).toContainEqual({ method: 'DELETE', path: '/v1/projects/:projectId' })
    expect(routes).toContainEqual({ method: 'POST', path: '/internal/loop/review' })
    for (const { method, path } of routes) {
      for (const authorization of [undefined, 'Bearer cw_read_key', `Basic ${TOKEN}`]) {
        const response = await ask(method, path, authorization)
        expect([method, path, response.status]).toEqual([method, path, 401])
        expect(await response.json()).toEqual({ error: 'unauthorized' })
      }
    }
  })

  test('a path spelled to slip past the guard is stopped by it, or is no route', async () => {
    const stopped = [401, 404]
    const spelled = ['//v1/reviews', '/%761/reviews', '/V1/reviews', '/v1%2Freviews']
    for (const path of [...spelled, '//internal/reviewer', '/%69nternal/reviewer']) {
      expect({ path, isStopped: stopped.includes(await statusOf('GET', path)) }).toEqual({
        path,
        isStopped: true,
      })
    }
  })

  test('an address without a host, where the router finds /v1 further in, is refused', async () => {
    const answer = Promise.withResolvers<string>()
    const socket = await Bun.connect({
      hostname: '127.0.0.1',
      port: app.port,
      socket: { data: (_, chunk) => answer.resolve(chunk.toString()) },
    })
    socket.write('GET /hidden-path/v1/reviews HTTP/1.1\r\nHost: no host\r\n\r\n')
    expect(await answer.promise).toStartWith('HTTP/1.1 401')
    socket.end()
  })

  test('studio gets through with it', async () => {
    for (const path of ['/v1', '/v1/nowhere']) {
      expect(await statusOf('GET', path)).toBe(401)
      expect(await statusOf('GET', path, `Bearer ${TOKEN}`)).toBe(404)
    }
    expect(await statusOf('GET', '/v1/reviews/pr/acme/shop/one', `Bearer ${TOKEN}`)).toBe(422)
  })

  test('what others send asks for its own key, and health for none', async () => {
    const webhook = await ask('POST', '/webhooks/github')
    expect(await webhook.json()).toEqual({ error: 'invalid signature' })
    const logs = await ask('POST', '/otlp/v1/logs')
    expect(await logs.json()).toEqual({ error: 'unknown or missing project key' })
    expect(await (await ask('GET', '/health')).json()).toMatchObject({ status: 'degraded' })
  })

  test('without a token of its own the worker answers nobody', () => {
    const { internalToken } = whiskersEnvConfig.app
    whiskersEnvConfig.app.internalToken = ''
    // Asked directly: a header loses the space at its end on the way.
    expect(authorized('Bearer ')).toBe(false)
    whiskersEnvConfig.app.internalToken = internalToken
  })
})

test('a browser is let in nowhere: no page asks the worker', async () => {
  const asPage = (method: string, path: string) =>
    fetch(`http://127.0.0.1:${app.port}${path}`, {
      method,
      headers: { origin: PAGE, 'access-control-request-method': 'POST' },
    })
  const answers = await Promise.all([
    asPage('OPTIONS', '/v1/reviews'),
    asPage('OPTIONS', '/api/42/envelope'),
    asPage('GET', '/health'),
  ])
  expect(answers.map(({ status }) => status)).toEqual([401, 404, 503])
  const names = answers.flatMap(({ headers }) => [...headers.keys()])
  expect(names.filter((name) => name.startsWith('access-control-'))).toEqual([])
})

test('a fault in what takes data in is not reported, or it would come in again', () => {
  const takesIn = app.routes
    .filter(({ method, path }) => method === 'POST' && !/^\/(v1|internal|webhooks)\//.test(path))
    .map(({ path }) => path.replaceAll(/:\w+/g, '7'))
  expect(takesIn).toContain('/otlp/v1/logs')
  expect(takesIn.filter((path) => !isIgnoredPath(path))).toEqual([])
})
