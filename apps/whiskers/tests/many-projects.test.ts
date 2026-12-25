import { afterAll, beforeAll, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { app } from '@code-whiskers/whiskers-api'
import { projectKeyTable, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { INTERNAL_TOKEN } from './setup'

const MANY = 500
/** As long as an id gets, one a Sentry DSN brought along: those of the sequence are far shorter. */
const IDS = Array.from({ length: MANY }, (_, at) => `${4_510_000_000_000 + at}`)
const BUSY = `${IDS.at(-1)}`
const STRANGER = '7'

const NOW = Date.now()
const HOUR = 3_600_000
const WINDOW = `from=${NOW - HOUR}&to=${NOW + HOUR}`

/** Over a socket, not `app.handle`: Bun reads no more than 16 KB of an address and its headers. */
const call = (path: string, init?: RequestInit) => Bun.fetch(new URL(path, app.server?.url), init)

const read = async (path: string) => {
  const headers = { authorization: `Bearer ${INTERNAL_TOKEN}` }
  const answer = await call(`/v1${path}`, { headers })
  return { status: answer.status, body: await answer.json().catch(() => null) }
}

async function send(path: string, project: string, body: string): Promise<void> {
  const headers = {
    authorization: `Bearer key-of-${project}`,
    'x-sentry-auth': `Sentry sentry_key=key-of-${project}`,
    'content-type': 'application/json',
  }
  expect((await call(path, { method: 'POST', headers, body })).status).toBe(200)
}

/** An error in a release, a log line and a span, each under the project's own names. */
async function sendEverything(project: string, at: number): Promise<void> {
  const nano = `${at}000000`
  const resource = {
    attributes: [{ key: 'service.name', value: { stringValue: `service-${project}` } }],
  }
  const event = {
    event_id: crypto.randomUUID().replaceAll('-', ''),
    message: `broken in ${project}`,
    environment: `env-${project}`,
    release: `web@${project}`,
  }
  await send(`/api/${project}/store/`, project, JSON.stringify(event))
  const line = { timeUnixNano: nano, severityNumber: 17, body: { stringValue: `no ${project}` } }
  await send(
    '/otlp/v1/logs',
    project,
    JSON.stringify({ resourceLogs: [{ resource, scopeLogs: [{ logRecords: [line] }] }] }),
  )
  const span = {
    traceId: project.padStart(32, 'a'),
    spanId: project.padStart(16, 'b'),
    name: `GET /${project}`,
    kind: 2,
    startTimeUnixNano: nano,
    endTimeUnixNano: `${at + 20}000000`,
  }
  await send(
    '/otlp/v1/traces',
    project,
    JSON.stringify({ resourceSpans: [{ resource, scopeSpans: [{ spans: [span] }] }] }),
  )
}

beforeAll(async () => {
  await emptyTestDatabase(db)
  app.listen({ port: 0, hostname: '127.0.0.1' })
  await db
    .insert(projectTable)
    .values([
      ...IDS.map((id) => ({ id, name: `app ${id}`, repository: `acme/app-${id}` })),
      { id: STRANGER, name: 'stranger', repository: 'other/web' },
    ])
  await db
    .insert(projectKeyTable)
    .values([BUSY, STRANGER].map((id) => ({ projectId: id, publicKey: `key-of-${id}`, label: '' })))
  await sendEverything(BUSY, NOW - HOUR / 2)
  await sendEverything(STRANGER, NOW)
})

afterAll(() => app.stop())

test.each([
  ['issues', '/issues?status=unresolved'],
  ['log lines', `/logs?${WINDOW}`],
  ['the log chart', `/logs/volume?${WINDOW}`],
  ['log patterns', `/log-patterns?${WINDOW}`],
  ['traces', `/traces?${WINDOW}`],
  ['the trace chart', `/traces/stats?${WINDOW}`],
  ['services', `/services?${WINDOW}`],
  ['the service charts', `/services/stats?${WINDOW}`],
  ['when anything came last', '/telemetry/latest?'],
  ['releases', '/releases?'],
  ['the overview', '/overview?range=24h'],
])(
  '%s of an organization with 500 projects are read whole, and of nobody else',
  async (_, path) => {
    const all = await read(`${path}&projectId=${encodeURIComponent(IDS.join(','))}`)
    expect(all.status).toBe(200)
    // Nobody but the last of them sent anything, so what is read of it is what is read of them all.
    expect(all.body).toEqual((await read(`${path}&projectId=${BUSY}`)).body)
    expect(all.body).not.toEqual((await read(path)).body)
  },
)

test('each of an organization’s 500 projects says which environments it names, and nobody else', async () => {
  const { body } = await read(`/issues/environments?projectId=${encodeURIComponent(IDS.join(','))}`)
  const namedBy = (projectId: string) => (projectId === BUSY ? [`env-${BUSY}`] : [])
  expect(body).toEqual({
    environments: namedBy(BUSY),
    projects: expect.arrayContaining(
      IDS.map((projectId) => ({
        projectId,
        environments: namedBy(projectId),
        appEnvironments: namedBy(projectId),
        hasUnnamed: false,
      })),
    ),
  })
})
