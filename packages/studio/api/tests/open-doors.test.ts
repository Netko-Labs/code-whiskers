import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { app, forwardToWhiskers } from '../src'

const STUDIO = 'https://whiskers.example'
// Compressed, so any reading of it as text on the way would break it.
const BODY = Bun.gzipSync('{"message":"ñ 猫"}')

type Handed = { url: string; headers: Headers; body: Uint8Array }
let handed: Handed | undefined
const worker = Bun.serve({
  port: 0,
  async fetch(request) {
    const { pathname, search } = new URL(request.url)
    handed = {
      url: pathname + search,
      headers: new Headers(request.headers),
      body: await request.bytes(),
    }
    return Response.json({ id: 'e1' }, { status: 202 })
  },
})
studioEnvConfig.whiskers.url = worker.url.href
beforeEach(() => {
  handed = undefined
})
afterAll(() => worker.stop(true))

test.each([
  ['/api/42/envelope/', 'Sentry SDKs'],
  ['/api/42/store', 'Sentry SDKs'],
  ['/api/42/deploys', 'CI'],
])('%s, tried in a browser, says that it takes a POST and from whom', async (path, sender) => {
  for (const method of ['GET', 'PUT']) {
    const answer = await app.handle(new Request(STUDIO + path, { method }))
    expect(answer.status).toBe(405)
    expect(answer.headers.get('allow')).toBe('POST')
    expect(await answer.json()).toEqual({ error: expect.stringContaining(`a POST: ${sender}`) })
  }
  expect(handed).toBeUndefined()
})

describe('what the worker checks itself reaches it untouched', () => {
  test.each([
    '/api/42/envelope/?sentry_key=k',
    '/api/42/envelope?sentry_key=k',
    '/api/42/store',
    '/api/42/deploys',
  ])('POST %s, from any origin and without a session', async (path) => {
    const checked = { 'x-sentry-auth': 'Sentry sentry_key=k', 'content-encoding': 'gzip' }
    const answer = await app.handle(
      new Request(STUDIO + path, {
        method: 'POST',
        headers: { ...checked, origin: 'https://customer.example' },
        body: BODY,
      }),
    )

    expect(answer.status).toBe(202)
    expect(handed?.url).toBe(path)
    expect(handed?.body).toEqual(BODY)
    expect(handed?.headers.toJSON()).toMatchObject(checked)
  })

  test.each(['envelope', 'store'])(
    'only the origin of /%s stays here: studio alone answers CORS',
    async (endpoint) => {
      const headers = { origin: 'https://customer.example' }
      const answer = await app.handle(
        new Request(`${STUDIO}/api/42/${endpoint}`, { method: 'POST', headers, body: BODY }),
      )

      expect(handed?.headers.has('origin')).toBe(false)
      expect(answer.headers.get('access-control-allow-origin')).toBe('*')
    },
  )

  test("GitHub's signature still matches the body it was made for", async () => {
    const sign = (body: Uint8Array) =>
      createHmac('sha256', 'webhook-secret').update(body).digest('hex')
    const headers = { 'x-hub-signature-256': `sha256=${sign(BODY)}`, 'x-github-event': 'push' }
    await forwardToWhiskers(
      new Request(`${STUDIO}/webhooks/github`, { method: 'POST', headers, body: BODY }),
    )

    expect(handed?.headers.get('x-github-event')).toBe('push')
    expect(handed?.headers.get('x-hub-signature-256')).toBe(
      `sha256=${sign(handed?.body ?? new Uint8Array())}`,
    )
  })
})
