import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { logLineTable, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq, sql } from 'drizzle-orm'
import { insertProject, rollUpUsage } from '../src/mutations'
import { getLatestTelemetry, getServiceStats, getServices } from '../src/queries'
import { expireTelemetry, ingestLogs, ingestSpans, parseLogs } from '../src/telemetry'

const NOW = Date.now()
const HOUR = 3_600_000
const DAY = 24 * HOUR
const [WEB, WORKER] = ['7', '8']

/** One line through the parser, so what the exporter's resource said ends up where reads look. */
const lineFrom = (service: string, resource: Record<string, string>, agoMs: number) =>
  parseLogs({
    resourceLogs: [
      {
        resource: {
          attributes: Object.entries({ 'service.name': service, ...resource }).map(
            ([key, stringValue]) => ({ key, value: { stringValue } }),
          ),
        },
        scopeLogs: [{ logRecords: [{ timeUnixNano: `${NOW - agoMs}000000` }] }],
      },
    ],
  }).rows

/** Past ingest, which would leave its mark on the project whenever it gets to it. */
const storeLine = (projectId: string, agoMs: number) =>
  db.insert(logLineTable).values(lineFrom('api', {}, agoMs).map((row) => ({ ...row, projectId })))

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: WEB, name: 'web', repository: 'acme/web', publicKey: 'k'.repeat(32) })
  await insertProject({ id: WORKER, name: 'worker', publicKey: 'w'.repeat(32) })
})

describe('the services of a window', () => {
  test('a service that stopped days ago is there when the window reaches it', async () => {
    await ingestLogs(WEB, lineFrom('retired', {}, 3 * DAY))
    expect(await getServices()).toEqual([])
    const [service] = await getServices({ from: new Date(NOW - 4 * DAY) })
    expect(service?.service).toBe('retired')
    expect(await getServices({ from: new Date(NOW - 2 * DAY), to: new Date(NOW) })).toEqual([])
  })

  test('name the environments they ran in, and narrow to one', async () => {
    await ingestLogs(WEB, [
      ...lineFrom('api', { 'deployment.environment.name': 'production' }, HOUR),
      ...lineFrom('api', { 'deployment.environment.name': 'staging' }, 2 * HOUR),
      ...lineFrom('cron', {}, HOUR),
    ])
    const environments = Object.fromEntries(
      (await getServices()).map((row) => [row.service, row.environments]),
    )
    expect(environments).toEqual({ api: ['production', 'staging'], cron: [] })
    const staging = await getServices({ environment: 'staging' })
    expect(staging.map((row) => [row.service, row.logs])).toEqual([['api', 1]])
  })
})

describe('services named after their pods', () => {
  test('come as the busiest 200, with how many there were', async () => {
    const line = { level: 'INFO', message: 'tick', timestamp: new Date(NOW - HOUR) }
    const pods = Array.from({ length: 450 }, (_, index) => ({ ...line, service: `pod-${index}` }))
    await ingestLogs(WEB, [...pods, { ...line, service: 'web' }, { ...line, service: 'web' }])
    const { services, total } = await getServiceStats({}, 6)
    expect(services).toHaveLength(200)
    expect(services[0]).toMatchObject({ service: 'web', logs: 2 })
    expect(total).toBe(451)
    const listed = await getServices()
    expect(listed).toHaveLength(200)
    expect(listed.map((row) => row.service)).toContain('web')
  })
})

describe('what is running', () => {
  test('is the newest version per environment, with its owner and linked repository', async () => {
    const release = (version: string, environment: string) => ({
      'service.version': version,
      'deployment.environment.name': environment,
      'service.owner': 'payments',
    })
    await ingestLogs(WEB, [
      ...lineFrom('api', release('2.0.0', 'production'), 5 * HOUR),
      ...lineFrom('api', release('2.1.0', 'production'), HOUR),
      ...lineFrom('api', release('3.0.0-rc.1', 'staging'), 2 * HOUR),
    ])
    await ingestSpans(WORKER, [
      {
        traceId: 't',
        spanId: 's',
        service: 'jobs',
        name: 'run',
        startTime: new Date(NOW - HOUR),
        durationMs: 5,
      },
    ])
    const { services } = await getServiceStats({}, 6)
    const of = (name: string) => services.find((row) => row.service === name)
    expect(of('api')).toMatchObject({
      owner: 'payments',
      repositories: ['acme/web'],
      runs: [
        { environment: 'production', version: '2.1.0', lastSeen: new Date(NOW - HOUR) },
        { environment: 'staging', version: '3.0.0-rc.1' },
      ],
    })
    expect(of('jobs')).toMatchObject({
      requests: 1,
      owner: null,
      repositories: [],
      runs: [{ environment: null, version: null }],
    })
  })
})

test('a service that only works within the requests of others is listed as it is counted', async () => {
  const span = { traceId: 't', durationMs: 5, startTime: new Date(NOW - HOUR) }
  await ingestSpans(WEB, [
    { ...span, spanId: 'a', service: 'api', name: 'GET /', kind: 2 },
    { ...span, spanId: 'b', parentSpanId: 'a', service: 'cache', name: 'get', kind: 3 },
  ])
  const { services } = await getServiceStats({}, 6)
  const counted = await getServices()
  expect(services.map(({ service }) => service)).toEqual(['api', 'cache'])
  expect(counted.map(({ service }) => service).sort()).toEqual(['api', 'cache'])
  expect(services[1]).toMatchObject({ requests: 0, logs: 0, lastSeen: new Date(NOW - HOUR) })
})

describe('a service that reports from two repositories', () => {
  test('names them in the same order whichever spoke last', async () => {
    await insertProject({
      id: '9',
      name: 'cart',
      repository: 'acme/cart',
      publicKey: 'c'.repeat(32),
    })
    const repositories = async () =>
      (await getServiceStats({}, 6)).services.map((service) => service.repositories)
    await ingestLogs('9', lineFrom('api', {}, 2 * HOUR))
    await ingestLogs(WEB, lineFrom('api', {}, HOUR))
    expect(await repositories()).toEqual([['acme/cart', 'acme/web']])
    await ingestLogs('9', lineFrom('api', {}, 0))
    expect(await repositories()).toEqual([['acme/cart', 'acme/web']])
  })
})

describe('a service that only logs', () => {
  test('has its lines counted per bucket, on the same clock as the requests of others', async () => {
    await ingestLogs(WORKER, [
      ...lineFrom('jobs', {}, 5.5 * HOUR),
      ...lineFrom('jobs', {}, 5.2 * HOUR),
      ...lineFrom('jobs', {}, 0.5 * HOUR),
    ])
    const window = { from: new Date(NOW - 6 * HOUR), to: new Date(NOW) }
    const { services } = await getServiceStats(window, 6)
    expect(services[0]).toMatchObject({ service: 'jobs', requests: 0, logs: 3 })
    expect(services[0]?.points.map((point) => point.logs)).toEqual([2, 0, 0, 0, 0, 1])
  })
})

describe('when anything last arrived', () => {
  test('is answered from everything stored, per signal and project', async () => {
    expect(await getLatestTelemetry()).toEqual({ lastLogAt: null, lastSpanAt: null })
    await ingestLogs(WEB, lineFrom('api', {}, 6 * DAY))
    const lastLogAt = new Date(NOW - 6 * DAY)
    expect(await getLatestTelemetry()).toEqual({ lastLogAt, lastSpanAt: null })
    expect(await getLatestTelemetry([WEB])).toEqual({ lastLogAt, lastSpanAt: null })
    expect(await getLatestTelemetry([WORKER])).toEqual({ lastLogAt: null, lastSpanAt: null })
  })

  test('is when it arrived for a project that was quiet while thousands of others came in', async () => {
    const lastLogAt = new Date(NOW - 2 * HOUR)
    await storeLine(WEB, 3 * HOUR)
    await db.update(projectTable).set({ lastLogAt }).where(eq(projectTable.id, WEB))
    expect((await getLatestTelemetry([WEB])).lastLogAt).toEqual(new Date(NOW - 3 * HOUR))
    await db.execute(sql`
      insert into log_line (project_id, service, level, message, timestamp)
      select ${WORKER}, 'jobs', 'INFO', 'tick', now() from generate_series(1, 10001)`)
    expect((await getLatestTelemetry([WEB])).lastLogAt).toEqual(lastLogAt)
  })

  test('survives retention: a project that went silent is not one that never sent', async () => {
    await storeLine(WEB, HOUR)
    await rollUpUsage(new Date(NOW))
    await expireTelemetry(new Date(NOW + 400 * DAY))
    const lastDay = new Date(new Date(NOW - HOUR).toISOString().slice(0, 10))
    expect((await getLatestTelemetry([WEB])).lastLogAt).toEqual(lastDay)
    expect((await getLatestTelemetry([WORKER])).lastLogAt).toBeNull()
  })
})
