import assert from 'node:assert/strict'
import { brotliCompressSync } from 'node:zlib'
import * as Sentry from '@sentry/node'

/**
 * A real Sentry SDK against running apps: it sends to studio's public address, as a customer's
 * would, and the result is read back from the worker. The defaults are what the sample env files
 * start with `PORTLESS=0`; CI passes its own through `repo smoke`.
 */
const STUDIO_URL = Bun.env.STUDIO_URL ?? 'http://localhost:3000'
const WHISKERS_URL = Bun.env.WHISKERS_URL ?? 'http://localhost:3002'
const INTERNAL_TOKEN = Bun.env.INTERNAL_TOKEN ?? 'code-whiskers-development'

type Project = { id: string; keys: [{ publicKey: string }] }
type Issue = { id: string; title: string; level: string; eventCount: number }

async function v1<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${WHISKERS_URL}/v1${path}`, {
    method,
    headers: { authorization: `Bearer ${INTERNAL_TOKEN}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  assert.ok(response.ok, `${method} /v1${path} answered ${response.status}`)
  return (await response.json()) as T
}

const project = await v1<Project>('POST', '/projects', { name: 'Sentry SDK check' })
const { publicKey } = project.keys[0]

const store = async (body: Uint8Array | string, { key = publicKey, encoding = '' } = {}) => {
  const response = await fetch(`${STUDIO_URL}/api/${project.id}/store/?sentry_key=${key}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(encoding && { 'content-encoding': encoding }),
    },
    body,
  })
  return response.status
}

async function issue(text: string): Promise<Issue> {
  const { issues } = await v1<{ issues: Issue[] }>('GET', `/issues?projectId=${project.id}`)
  const found = issues.find(({ title }) => title.includes(text))
  assert.ok(found, `no issue says "${text}" among ${JSON.stringify(issues)}`)
  return found
}

try {
  const dsn = new URL(`/${project.id}`, STUDIO_URL)
  dsn.username = publicKey
  Sentry.init({ dsn: dsn.href, environment: 'e2e', release: 'sentry-sdk@1.0.0' })

  const fail = () => Sentry.captureException(new Error('the SDK caught this'))
  fail()
  // Between the two, or the SDK drops the second as a repeat.
  Sentry.captureMessage('the SDK says this', 'warning')
  fail()
  // A dev server compiles studio when the first request arrives.
  assert.ok(await Sentry.flush(60_000), 'the SDK could not deliver its events')

  const error = await issue('the SDK caught this')
  assert.equal(error.eventCount, 2, 'the same error twice is one issue')
  assert.equal((await issue('the SDK says this')).level, 'warning')
  const event = await v1<Record<string, unknown>>('GET', `/issues/${error.id}/events/latest`)
  assert.equal(event.environment, 'e2e')
  assert.equal(event.release, 'sentry-sdk@1.0.0')

  const eventId = crypto.randomUUID().replaceAll('-', '')
  const retried = JSON.stringify({ event_id: eventId, message: `sent twice ${eventId}` })
  assert.equal(await store(retried), 200)
  assert.equal(await store(brotliCompressSync(retried), { encoding: 'br' }), 200)
  assert.equal((await issue(eventId)).eventCount, 1, 'a retried event counts once')

  assert.equal(await store(retried, { key: 'wrong' }), 401)
  assert.equal(await store('{not json'), 400)
  assert.equal(await store(new Uint8Array(2 * 1024 * 1024)), 413)

  console.log(`✅ the Sentry SDK reports to ${STUDIO_URL}`)
} finally {
  // The SDK says goodbye when it closes, and a worker in development creates a project it is told of.
  await Sentry.close(5_000)
  await v1('DELETE', `/projects/${project.id}`)
}
