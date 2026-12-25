import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { app } from '@code-whiskers/whiskers-api'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { db } from '@code-whiskers/whiskers-repository'
import { MAX_EVENT_BYTES } from '@code-whiskers/whiskers-service'
import { INTERNAL_TOKEN, logged } from './setup'

type Key = { id: string; publicKey: string }
type Project = { id: string; keys: [Key, ...Key[]] }
type IssuePage = { issues: { id: string; title: string; eventCount: number }[]; total: number }

const call = (
  method: string,
  path: string,
  body?: RequestInit['body'],
  headers: Record<string, string> = {},
) => app.handle(new Request(`http://whiskers.test${path}`, { method, headers, body }))

/** `/v1` as studio reaches it. */
async function v1<T>(method: string, path: string, body?: unknown): Promise<T> {
  const answer = await call(method, `/v1${path}`, body ? JSON.stringify(body) : undefined, {
    authorization: `Bearer ${INTERNAL_TOKEN}`,
    'content-type': 'application/json',
  })
  expect(answer.status).toBe(200)
  return (await answer.json()) as T
}

const newProject = (name: string) => v1<Project>('POST', '/projects', { name })
const issuesOf = (project: Project) => v1<IssuePage>('GET', `/issues?projectId=${project.id}`)

const thrown = (value: string, patch: Record<string, unknown> = {}) => ({
  event_id: crypto.randomUUID().replaceAll('-', ''),
  exception: {
    values: [
      {
        type: 'TypeError',
        value,
        stacktrace: { frames: [{ filename: 'src/cart.ts', function: 'total', lineno: 12 }] },
      },
    ],
  },
  ...patch,
})

/** As the SDKs send it: a header line, then an item header and its payload. */
const envelope = (event: Record<string, unknown>) =>
  [{ event_id: event.event_id }, { type: 'event' }, event].map((x) => JSON.stringify(x)).join('\n')

const send = (project: Project, event: Record<string, unknown>, key = project.keys[0].publicKey) =>
  call('POST', `/api/${project.id}/envelope/`, envelope(event), {
    'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${key}, sentry_client=test/1`,
  })

beforeEach(() => emptyTestDatabase(db))

describe('an error an SDK sends', () => {
  test('is stored, grouped with its like, and reads back whole', async () => {
    const project = await newProject('web')
    const event = thrown('price is undefined', { environment: 'production', release: 'web@1.4.0' })

    const answer = await send(project, event)
    expect(await answer.json()).toEqual({ id: event.event_id })
    await send(project, thrown('price is undefined'))
    await send(project, thrown('the cart is empty', { fingerprint: ['cart'] }))

    const { issues, total } = await issuesOf(project)
    expect(total).toBe(2)
    const issue = issues.find(({ title }) => title.includes('price is undefined'))
    expect(issue?.eventCount).toBe(2)
    expect(await v1('GET', `/issues/${issue?.id}/events/oldest`)).toMatchObject({
      eventId: event.event_id,
      environment: 'production',
      release: 'web@1.4.0',
    })
  })

  test('counts once, however often the SDK retries it', async () => {
    const project = await newProject('web')
    const event = thrown('price is undefined')
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await send(project, event)).status).toBe(200)
    }

    expect((await issuesOf(project)).issues).toMatchObject([{ eventCount: 1 }])
  })

  test('arrives compressed, and through the older store endpoint', async () => {
    const project = await newProject('web')
    const path = `/api/${project.id}/store/?sentry_key=${project.keys[0].publicKey}`
    const body = Bun.gzipSync(JSON.stringify(thrown('ñandú 猫')))

    expect((await call('POST', path, body, { 'content-encoding': 'gzip' })).status).toBe(200)
    expect((await issuesOf(project)).issues[0]?.title).toContain('ñandú 猫')
  })

  test('is refused past the megabyte Sentry takes, however small it was packed', async () => {
    const project = await newProject('web')
    const path = `/api/${project.id}/store/?sentry_key=${project.keys[0].publicKey}`
    const body = Bun.gzipSync(JSON.stringify(thrown('x'.repeat(MAX_EVENT_BYTES))))

    logged.length = 0
    expect((await call('POST', path, body, { 'content-encoding': 'gzip' })).status).toBe(413)
    expect((await issuesOf(project)).total).toBe(0)
    // The SDK drops it without a word.
    const refused = logged.find(({ message }) => message === 'request refused')
    expect(refused?.level).toBe('warn')
    expect(JSON.parse(refused?.fields ?? '')).toEqual({
      path: `/api/${project.id}/store/`,
      status: 413,
      refusal: 'body over 1 MiB sent or 1 MiB decoded',
    })
  })
})

test('a batch that is no export is refused and logged, one of a stranger only refused', async () => {
  const project = await newProject('web')
  const batch = (key: string) =>
    call('POST', '/otlp/v1/logs', '{"resourceLogs": 5}', {
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
    })
  const refusals = () => logged.filter(({ message }) => message === 'request refused')

  logged.length = 0
  expect((await batch('x'.repeat(32))).status).toBe(401)
  expect(refusals()).toEqual([])
  expect((await batch(project.keys[0].publicKey)).status).toBe(400)
  expect(refusals()).toMatchObject([{ level: 'warn' }])
})

describe('the key decides', () => {
  test('only an enabled key of that project gets an event in', async () => {
    const [web, api] = [await newProject('web'), await newProject('api')]
    const added = await v1<Key>('POST', `/projects/${web.id}/keys`, { label: 'old release' })
    await v1('PATCH', `/projects/${web.id}/keys/${added.id}`, { isEnabled: false })

    for (const key of [
      '',
      'x'.repeat(32),
      'é'.repeat(32),
      api.keys[0].publicKey,
      added.publicKey,
    ]) {
      expect((await send(web, thrown('nope'), key)).status).toBe(401)
    }
    expect((await issuesOf(web)).total).toBe(0)
  })

  test('in production an unknown project is refused, not created', async () => {
    const unknown = { id: '999', keys: [{ id: '', publicKey: 'x'.repeat(32) }] } satisfies Project
    whiskersEnvConfig.app.dev = false
    try {
      expect((await send(unknown, thrown('nope'))).status).toBe(401)
    } finally {
      whiskersEnvConfig.app.dev = true
    }
    expect(await v1<Project[]>('GET', '/projects')).toEqual([])
  })
})
