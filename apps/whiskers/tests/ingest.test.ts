import { beforeEach, describe, expect, test } from 'bun:test'
import { randomBytes } from 'node:crypto'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { db } from '@code-whiskers/whiskers-repository'
import { MAX_EVENT_BYTES } from '@code-whiskers/whiskers-service'
import {
  call,
  envelope,
  issuesOf,
  type Key,
  logged,
  newProject,
  type Project,
  send,
  sendEnvelope,
  thrown,
  v1,
} from './setup'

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

  test('is stored when a phone sends a screenshot of some megabytes beside it', async () => {
    const project = await newProject('phone')
    const screenshot = randomBytes(4 * MAX_EVENT_BYTES)
    const beside = JSON.stringify({ type: 'attachment', length: screenshot.byteLength })
    const body = Buffer.concat([
      Buffer.from(`${envelope(thrown('crashed on launch'))}\n${beside}\n`),
      screenshot,
    ])

    expect((await sendEnvelope(project, body)).status).toBe(200)
    expect((await issuesOf(project)).total).toBe(1)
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

  test('one that a page forwards through its own server gets in by the DSN it names', async () => {
    const [web, api] = [await newProject('web'), await newProject('api')]
    const forward = (dsn?: string) => {
      const [, ...items] = envelope(thrown('the cart is empty')).split('\n')
      const body = [JSON.stringify({ dsn }), ...items].join('\n')
      return call('POST', `/api/${web.id}/envelope/`, body)
    }

    logged.length = 0
    for (const dsn of [undefined, 'no address', `https://${api.keys[0].publicKey}@e.test/1`]) {
      expect((await forward(dsn)).status).toBe(401)
    }
    expect(logged.filter(({ level }) => level === 'warn')).toEqual([])

    expect((await forward(`https://${web.keys[0].publicKey}@e.test/1`)).status).toBe(200)
    expect((await issuesOf(web)).issues).toMatchObject([{ eventCount: 1 }])
  })

  test('one that comes packed names its key outside, and is not unpacked to find it', async () => {
    const project = await newProject('web')
    const [{ publicKey }] = project.keys
    const [, ...items] = envelope(thrown('the cart is empty')).split('\n')
    const packed = Bun.gzipSync(
      [JSON.stringify({ dsn: `https://${publicKey}@e.test/1` }), ...items].join('\n'),
    )
    const arrive = (headers: Record<string, string>) =>
      call('POST', `/api/${project.id}/envelope/`, packed, {
        'content-encoding': 'gzip',
        ...headers,
      })

    expect((await arrive({})).status).toBe(401)
    expect((await arrive({ authorization: `DSN ${publicKey}` })).status).toBe(200)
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
