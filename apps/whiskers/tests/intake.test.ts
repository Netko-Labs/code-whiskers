import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { saveRefusals } from '@code-whiskers/whiskers-service'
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
  v1,
} from './setup'

const { ingest } = whiskersEnvConfig
const before = { ...ingest }
beforeEach(() => Object.assign(ingest, { errorsPerMinute: 3, telemetryPerMinute: 10 }))
afterAll(() => Object.assign(ingest, before))

/** What three a minute come to, less the time a slow machine took to get there. */
const ONE_IN_TWENTY_SECONDS = [15, 21] as const

const keyOf = (project: Project) => project.keys[0].publicKey
/** The key as every door takes it. */
const headersOf = (project: Project) => ({
  authorization: `DSN ${keyOf(project)}`,
  'x-codewhiskers-key': keyOf(project),
  'content-type': 'application/json',
})
const eventsOf = async (project: Project) =>
  (await issuesOf(project)).issues.reduce((sum, { eventCount }) => sum + eventCount, 0)

const flood = async (project: Project, times: number) =>
  await Promise.all(Array.from({ length: times }, () => send(project, thrown('render loop'))))

const logs = (lines: number) =>
  JSON.stringify({ resourceLogs: [{ scopeLogs: [{ logRecords: Array(lines).fill({}) }] }] })

const exportLogs = (project: Project, lines: number) =>
  call('POST', '/otlp/v1/logs', logs(lines), {
    'content-type': 'application/json',
    'x-codewhiskers-key': keyOf(project),
  })

const linesOf = async (project: Project) =>
  (await v1<unknown[]>('GET', `/logs?projectId=${project.id}`)).length

const deploy = (project: Project, body: RequestInit['body'], type = 'application/json') =>
  call('POST', `/api/${project.id}/deploys`, body, {
    'content-type': type,
    authorization: `DSN ${keyOf(project)}`,
  })
const DEPLOYED = JSON.stringify({ version: '1.4.0', environment: 'production' })

/** Sends one body several times over, and lets nobody read it before all of them are let in. */
async function atOnce(times: number, path: string, project: Project, text: string) {
  const everybody = Promise.withResolvers<void>()
  let reading = 0
  const body = () =>
    new ReadableStream(
      {
        async pull(controller) {
          reading += 1
          if (reading === times) everybody.resolve()
          await everybody.promise
          controller.enqueue(new TextEncoder().encode(text))
          controller.close()
        },
      },
      { highWaterMark: 0 },
    )
  const answers = await Promise.all(
    Array.from({ length: times }, () => call('POST', path, body(), headersOf(project))),
  )
  return answers.map(({ status }) => status).sort()
}

/** A body that says whether anybody looked into it. */
function unreadBody() {
  const looked = { isRead: false }
  const body = new ReadableStream(
    {
      pull(controller) {
        looked.isRead = true
        controller.enqueue(new TextEncoder().encode('{}'))
        controller.close()
      },
    },
    { highWaterMark: 0 },
  )
  return { looked, body }
}

describe('a flood of errors', () => {
  test('stores what a minute holds, and no other project notices', async () => {
    const [flooding, quiet] = [await newProject('web'), await newProject('api')]
    const answers = await flood(flooding, 40)
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(3)
    expect(answers.filter(({ status }) => status === 429)).toHaveLength(37)
    expect(await eventsOf(flooding)).toBe(3)

    expect((await send(quiet, thrown('one of its own'))).status).toBe(200)
    expect(await eventsOf(quiet)).toBe(1)
  })

  test.each([
    ['envelope', envelope(thrown('render loop')), 200],
    ['store', JSON.stringify(thrown('render loop')), 200],
    ['deploys', DEPLOYED, 201],
  ])('all at once through /%s is counted again when it has been read', async (door, text, ok) => {
    const project = await newProject('web')
    const answers = await atOnce(5, `/api/${project.id}/${door}`, project, text)
    expect(answers).toEqual([ok, ok, ok, 429, 429])
  })

  test('is told how long to wait, by the header SDKs read and the one everybody does', async () => {
    const project = await newProject('web')
    await flood(project, 4)
    const answer = await send(project, thrown('one more'))
    expect(answer.status).toBe(429)
    const wait = answer.headers.get('retry-after')
    expect(Number(wait)).toBeWithin(...ONE_IN_TWENTY_SECONDS)
    expect(answer.headers.get('x-sentry-rate-limits')).toBe(`${wait}:error:project`)
    expect(await answer.json()).toEqual({
      error: expect.stringContaining('3 errors and deploy reports a minute'),
    })
    const store = `/api/${project.id}/store/?sentry_key=${keyOf(project)}`
    const legacy = await call('POST', store, JSON.stringify(thrown('one more')))
    expect(legacy.status).toBe(429)
    expect(legacy.headers.get('x-sentry-rate-limits')).toMatch(/^\d+:error:project$/)
  })

  test('is not read once the budget is empty', async () => {
    const project = await newProject('web')
    await flood(project, 4)
    await exportLogs(project, 10)
    const headers = headersOf(project)
    for (const path of ['envelope', 'store', 'deploys']) {
      const { looked, body } = unreadBody()
      expect((await call('POST', `/api/${project.id}/${path}`, body, headers)).status).toBe(429)
      expect(looked.isRead).toBe(false)
    }
    const { looked, body } = unreadBody()
    const { authorization: _, ...asExporter } = headers
    expect((await call('POST', '/otlp/v1/traces', body, asExporter)).status).toBe(429)
    expect(looked.isRead).toBe(false)
  })

  test('leaves room for what is no error, and for the test event of the console', async () => {
    const project = await newProject('web')
    const session = envelope({ sid: 'a', status: 'ok' }, 'session')
    for (let sent = 0; sent < 10; sent += 1) {
      expect((await sendEnvelope(project, session)).status).toBe(200)
    }
    expect((await flood(project, 4)).filter(({ status }) => status === 200)).toHaveLength(3)
    await v1('POST', `/projects/${project.id}/test-event`)
    expect(await eventsOf(project)).toBe(4)
  })

  test('is said with the project, in requests and with the limit', async () => {
    const project = await newProject('web')
    await flood(project, 10)
    await saveRefusals()
    expect(await v1('GET', `/projects/${project.id}`)).toMatchObject({
      refusedToday: { errors: 7, telemetry: 0, perMinute: { errors: 3, telemetry: 10 } },
    })
  })
})

describe('logs and spans', () => {
  test('a batch bigger than what is left is stored whole, and the next one waits', async () => {
    const project = await newProject('web')
    expect((await exportLogs(project, 9)).status).toBe(200)
    expect((await exportLogs(project, 21)).status).toBe(200)
    const answer = await exportLogs(project, 1)
    expect(answer.status).toBe(429)
    expect(answer.headers.get('retry-after')).toBe('60')
    expect(answer.headers.has('x-sentry-rate-limits')).toBe(false)
    expect(await linesOf(project)).toBe(30)
    expect((await send(project, thrown('errors have a budget of their own'))).status).toBe(200)
  })

  test('batches that came all at once are counted one after the other', async () => {
    const project = await newProject('web')
    const answers = await atOnce(3, '/otlp/v1/logs', project, logs(9))
    expect(answers).toEqual([200, 200, 429])
    expect(await linesOf(project)).toBe(18)
  })
})

describe('a deploy report', () => {
  test('counts as one error', async () => {
    const project = await newProject('web')
    for (let sent = 0; sent < 3; sent += 1) {
      expect((await deploy(project, DEPLOYED)).status).toBe(201)
    }
    const answer = await deploy(project, DEPLOYED)
    expect(answer.status).toBe(429)
    expect(Number(answer.headers.get('retry-after'))).toBeWithin(...ONE_IN_TWENTY_SECONDS)
    expect((await send(project, thrown('no room for it'))).status).toBe(429)
  })

  test('may be a form, and says what is wrong with it', async () => {
    const project = await newProject('web')
    const form = 'application/x-www-form-urlencoded'
    expect((await deploy(project, 'version=1.4.0&environment=production', form)).status).toBe(201)
    for (const [body, error] of [
      ['{"environment":"production"}', 'version: Invalid input: expected string'],
      ['{"version"', 'body: Invalid input: expected object'],
    ] as const) {
      const answer = await deploy(project, body)
      expect(answer.status).toBe(422)
      expect(await answer.json()).toEqual({ error: expect.stringContaining(error) })
    }
  })

  test('that is refused is in the log with the reason, as at every other door', async () => {
    const project = await newProject('web')
    await v1('PATCH', `/projects/${project.id}`, { repository: 'acme/web' })
    const elsewhere = { version: '1.4.0', environment: 'production', repository: 'acme/api' }

    logged.length = 0
    expect((await deploy(project, '{"environment":"production"}')).status).toBe(422)
    expect((await deploy(project, JSON.stringify(elsewhere))).status).toBe(422)
    const refused = logged.filter(({ message }) => message === 'request refused')
    expect(refused.map(({ level, fields }) => ({ level, ...JSON.parse(fields) }))).toEqual(
      ['version: Invalid input', 'repository must be acme/web'].map((reason) => ({
        level: 'warn',
        path: `/api/${project.id}/deploys`,
        status: 422,
        refusal: expect.stringContaining(reason),
      })),
    )
  })
})
