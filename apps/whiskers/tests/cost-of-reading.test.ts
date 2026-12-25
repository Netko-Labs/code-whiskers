import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { MAX_EVENT_BYTES } from '@code-whiskers/whiskers-service'
import {
  call,
  envelope,
  issuesOf,
  logged,
  newProject,
  type Project,
  send,
  sendEnvelope,
  thrown,
} from './setup'

const { ingest } = whiskersEnvConfig
const before = { ...ingest }
beforeEach(() => Object.assign(ingest, { errorsPerMinute: 2, telemetryPerMinute: 150 }))
afterAll(() => Object.assign(ingest, before))

const PACKED = { 'content-encoding': 'gzip' }

const post = (project: Project, door: string, body: string, headers: Record<string, string> = {}) =>
  call('POST', `/api/${project.id}/${door}`, body, {
    authorization: `DSN ${project.keys[0].publicKey}`,
    ...headers,
  })

describe('what was read counts as one error', () => {
  test.each([
    ['an event that is none', 'envelope', '{}\n{"type":"event"}\n["boom"]', {}, 200],
    ['a megabyte without an event', 'envelope', `{}\n${' '.repeat(MAX_EVENT_BYTES)}`, {}, 200],
    ['a body that does not unpack', 'envelope', 'no gzip', PACKED, 400],
    ['an event that is none, on /store', 'store', '["boom"]', {}, 400],
    ['a deploy report that is none', 'deploys', '["1.4.0"]', {}, 422],
    ['a deploy report of a megabyte', 'deploys', ' '.repeat(MAX_EVENT_BYTES + 1), {}, 413],
  ])('%s', async (_what, door, body, headers, status) => {
    const project = await newProject('web')
    for (let sent = 0; sent < 2; sent += 1) {
      expect((await post(project, door, body, headers)).status).toBe(status)
    }
    expect((await post(project, door, body, headers)).status).toBe(429)
    expect((await send(project, thrown('no room for it'))).status).toBe(429)
  })

  test('but not a session, of which a page sends one each time it opens', async () => {
    const project = await newProject('web')
    const session = envelope({ sid: 'a', status: 'ok' }, 'session')
    for (let sent = 0; sent < 5; sent += 1) {
      expect((await sendEnvelope(project, session)).status).toBe(200)
    }
    expect((await send(project, thrown('there is room for it'))).status).toBe(200)
  })
})

describe('an envelope that names its key itself is read to the end of that line, until the key is known', () => {
  /** Gives out one piece each time it is asked for more, and counts them. */
  function inPieces(pieces: Iterable<string>) {
    const left = pieces[Symbol.iterator]()
    const sent = { taken: 0, body: new ReadableStream<Uint8Array>() }
    const pull = (controller: ReadableStreamDefaultController<Uint8Array>) => {
      const { done, value } = left.next()
      if (done) return controller.close()
      sent.taken += 1
      controller.enqueue(new TextEncoder().encode(value))
    }
    sent.body = new ReadableStream({ pull }, { highWaterMark: 0 })
    return sent
  }
  const forward = (project: Project, { body }: { body: ReadableStream }, headers = {}) =>
    call('POST', `/api/${project.id}/envelope/`, body, headers)
  const naming = ({ keys }: Project) =>
    `${JSON.stringify({ dsn: `https://${keys[0].publicKey}@errors.test/1` })}\n`
  function* endless(first: string) {
    yield first
    while (true) yield 'x'.repeat(4_096)
  }

  test('that of a stranger no further, whatever follows it', async () => {
    const [web, api] = [await newProject('web'), await newProject('api')]
    for (const line of ['{}\n', 'no envelope\n', '\n', naming(api)]) {
      const sent = inPieces(endless(line))
      expect((await forward(web, sent)).status).toBe(401)
      expect(sent.taken).toBe(1)
    }
  })

  test('one without an end is given up after sixteen kilobytes', async () => {
    const sent = inPieces(endless('{"dsn":"'))
    expect((await forward(await newProject('web'), sent)).status).toBe(401)
    expect(sent.taken).toBe(5)
  })

  test('one that is packed not at all', async () => {
    const project = await newProject('web')
    const sent = inPieces(endless(naming(project)))
    expect((await forward(project, sent, PACKED)).status).toBe(401)
    expect(sent.taken).toBe(0)
  })

  test('one that breaks off is a stranger like any other, and no fault of ours', async () => {
    const broken = function* () {
      yield '{"dsn":'
      throw new Error('the connection was closed')
    }
    const project = await newProject('web')
    logged.length = 0
    expect((await forward(project, inPieces(broken()))).status).toBe(401)
    expect(logged.filter(({ level }) => level === 'warn' || level === 'error')).toEqual([])
  })

  test('a sender who is known and then goes away is none either', async () => {
    const project = await newProject('web')
    const gone = new AbortController()
    const broken = function* () {
      yield `${naming(project)}{"type":"event"}\n`
      gone.abort(new DOMException('The connection was closed.', 'AbortError'))
      throw gone.signal.reason
    }
    logged.length = 0
    const { body } = inPieces(broken())
    await call('POST', `/api/${project.id}/envelope/`, body, {}, gone.signal)
    expect(logged).toMatchObject([{ level: 'info', message: 'the sender went away' }])
  })

  test('that of a project without a budget no further either', async () => {
    const project = await newProject('web')
    for (let sent = 0; sent < 2; sent += 1) await send(project, thrown('one too many'))
    const sent = inPieces(endless(naming(project)))
    expect((await forward(project, sent)).status).toBe(429)
    expect(sent.taken).toBe(1)
  })

  test('and then the rest, wherever the line was cut', async () => {
    const project = await newProject('web')
    const line = naming(project)
    const [, ...items] = envelope(thrown('the cart is empty')).split('\n')
    const rest = items.join('\n')
    for (const pieces of [
      [line.slice(0, 20), line.slice(20, -1), '\n', rest.slice(0, 40), rest.slice(40)],
      [`${line}${rest}`],
    ]) {
      expect((await forward(project, inPieces(pieces))).status).toBe(200)
    }
    expect((await issuesOf(project)).issues).toMatchObject([{ eventCount: 1 }])
  })
})

describe('a batch counts for its lines, or for what it was to read if that is more', () => {
  const Empty = Array.from({ length: 20_000 }, () => '{}').join()
  const exportLogs = (project: Project, body: string, headers: Record<string, string> = {}) =>
    call('POST', '/otlp/v1/logs', body, {
      'content-type': 'application/json',
      'x-codewhiskers-key': project.keys[0].publicKey,
      ...headers,
    })
  const lineOf = (attributes: number) => {
    const attribute = { key: 'http.request.method', value: { stringValue: 'GET' } }
    const logRecords = [{ body: {}, attributes: Array(attributes).fill(attribute) }]
    return JSON.stringify({ resourceLogs: [{ scopeLogs: [{ logRecords }] }] })
  }

  test.each([
    ['lists without a line in them', `{"resourceLogs":[${Empty}]}`, 200],
    ['lists that are no export', `[${Empty}]`, 400],
    [
      'three megabytes without a line',
      `{"resourceLogs":[]${' '.repeat(3 * MAX_EVENT_BYTES)}}`,
      200,
    ],
  ])('%s', async (_what, body, status) => {
    const project = await newProject('web')
    expect((await exportLogs(project, body)).status).toBe(status)
    expect((await exportLogs(project, lineOf(1))).status).toBe(429)
  })

  test('a batch that does not unpack', async () => {
    const project = await newProject('web')
    for (const status of [400, 400, 429]) {
      expect((await exportLogs(project, 'no gzip', PACKED)).status).toBe(status)
    }
  })

  test('a line with forty attributes is one line', async () => {
    const project = await newProject('web')
    for (let sent = 0; sent < 100; sent += 1) {
      expect((await exportLogs(project, lineOf(40))).status).toBe(200)
    }
  })
})
