import { afterAll, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  eventTable,
  issueTable,
  logLineTable,
  projectTable,
  type StudioLimits,
  spanTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import type { TransactionSQL } from 'bun'
import {
  ingestLimits,
  limitsReport,
  maxConcurrentReviews,
  refreshLimits,
  retentionDays,
} from '../src/limits'
import { forgetLimits } from '../src/limits/limits'
import { dropStudioCache } from '../src/shared/studio/studio-client'
import { expireTelemetry } from '../src/telemetry'

const NOW = new Date('2026-10-05T12:00:00.000Z')
const PROJECT = 'limits'
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000)

const studio: { limits?: Partial<StudioLimits>; isSilent: boolean } = { isSilent: false }
const server = Bun.serve({
  port: 0,
  fetch: () =>
    studio.isSilent
      ? new Response('starting', { status: 502 })
      : Response.json({
          settings: {},
          credentials: {},
          ...(studio.limits && { limits: studio.limits }),
        }),
})
const answer = (limits?: Partial<StudioLimits>) => {
  Object.assign(studio, { isSilent: false, limits })
  dropStudioCache('reviewer')
}
const fallSilent = () => {
  studio.isSilent = true
  dropStudioCache('reviewer')
}

const before = { ...whiskersEnvConfig.app }
beforeAll(async () => {
  await db.insert(projectTable).values({ id: PROJECT, name: PROJECT })
})
afterAll(async () => {
  Object.assign(whiskersEnvConfig.app, before)
  server.stop(true)
  await db.delete(projectTable)
})

const kept = async () => ({
  logs: (await db.select().from(logLineTable)).map((line) => line.message).sort(),
  spans: (await db.select().from(spanTable)).map((span) => span.name).sort(),
  events: (await db.select().from(eventTable)).map((event) => event.message).sort(),
})

beforeEach(async () => {
  forgetLimits()
  Object.assign(whiskersEnvConfig.app, {
    internalToken: 'internal-test-token',
    webBaseUrl: server.url.origin,
  })
  await Promise.all([db.delete(logLineTable), db.delete(spanTable), db.delete(issueTable)])
  const [issue] = await db
    .insert(issueTable)
    .values({ projectId: PROJECT, fingerprint: 'f', title: 'boom' })
    .returning()
  for (const age of [1, 20, 120]) {
    const row = { projectId: PROJECT, service: 'api' }
    const at = daysAgo(age)
    await db
      .insert(logLineTable)
      .values({ ...row, level: 'INFO', message: `day ${age}`, timestamp: at })
    await db.insert(spanTable).values({
      ...row,
      traceId: 't',
      spanId: `s${age}`,
      name: `day ${age}`,
      startTime: at,
      durationMs: 1,
    })
    await db.insert(eventTable).values({
      projectId: PROJECT,
      issueId: issue?.id ?? '',
      message: `day ${age}`,
      payload: {},
      receivedAt: at,
    })
  }
})

const EVERYTHING = ['day 1', 'day 120', 'day 20']

/** How many rows each statement that runs in a transaction reads back. */
function watchTransactions(): number[] {
  const sizes: number[] = []
  const begin = db.$client.begin.bind(db.$client)
  const watched = (run: (client: TransactionSQL) => Promise<unknown>) =>
    begin(async (client) => {
      const asked = spyOn(client, 'unsafe')
      const result = await run(client)
      const answers = asked.mock.results.map(({ value }) => value as Promise<unknown[]>)
      for (const rows of await Promise.all(answers)) sizes.push(rows.length)
      return result
    })
  spyOn(db.$client, 'begin').mockImplementation(watched as typeof begin)
  return sizes
}

describe('how long errors, logs and traces are kept', () => {
  test('nothing is deleted while a studio that never answered may want it kept longer', async () => {
    fallSilent()
    expect(await retentionDays()).toBeNull()
    expect(await expireTelemetry(NOW)).toEqual({ logs: 0, spans: 0, events: 0 })
    expect(await kept()).toEqual({ logs: EVERYTHING, spans: EVERYTHING, events: EVERYTHING })
  })

  test('the console wins over the env, errors on a clock of their own', async () => {
    answer({ errorRetentionDays: 200, telemetryRetentionDays: 30 })
    expect(await expireTelemetry(NOW)).toEqual({ logs: 1, spans: 1, events: 0 })
    expect(await kept()).toEqual({
      logs: ['day 1', 'day 20'],
      spans: ['day 1', 'day 20'],
      events: EVERYTHING,
    })
  })

  test('a shorter window can remove millions of rows: none is read back, and nobody waits', async () => {
    answer({ errorRetentionDays: 10, telemetryRetentionDays: 10 })
    const sizes = watchTransactions()
    const shared = spyOn(db.$client, 'unsafe')

    expect(await expireTelemetry(NOW)).toEqual({ logs: 2, spans: 2, events: 2 })
    expect(shared).not.toHaveBeenCalled()
    expect(sizes).toEqual([1, 1, 1])
    mock.restore()
  })

  test('a studio that stops answering is held to its last word', async () => {
    answer({ errorRetentionDays: 200, telemetryRetentionDays: 200 })
    await retentionDays()
    fallSilent()
    expect(await expireTelemetry(NOW)).toEqual({ logs: 0, spans: 0, events: 0 })
  })

  test('unset, or never heard of by an older studio, means the env windows', async () => {
    const inherited = {
      errors: whiskersEnvConfig.telemetry.errorEventRetentionDays,
      telemetry: whiskersEnvConfig.telemetry.retentionDays,
    }
    answer({ errorRetentionDays: null, telemetryRetentionDays: null })
    expect(await retentionDays()).toEqual(inherited)
    answer()
    expect(await retentionDays()).toEqual(inherited)
  })

  test('a worker without a studio follows its env', async () => {
    whiskersEnvConfig.app.internalToken = ''
    answer()
    await expireTelemetry(NOW)
    expect(await kept()).toEqual({
      logs: ['day 1'],
      spans: ['day 1'],
      events: ['day 1', 'day 20'],
    })
  })
})

describe('how many reviews run at once', () => {
  test('is the console’s number from the next admission on, else the env’s', async () => {
    answer({ maxConcurrentReviews: 8 })
    expect(await maxConcurrentReviews()).toBe(8)
    answer({ maxConcurrentReviews: null })
    expect(await maxConcurrentReviews()).toBe(whiskersEnvConfig.review.maxConcurrentReviews)
  })
})

describe('what a project may send in a minute', () => {
  test('is studio’s last word, which no request waits for', async () => {
    const { errorsPerMinute, telemetryPerMinute } = whiskersEnvConfig.ingest
    const inherited = { errors: errorsPerMinute, telemetry: telemetryPerMinute }
    answer({ ingestErrorsPerMinute: 50, ingestTelemetryPerMinute: null })
    expect(ingestLimits()).toEqual(inherited)
    await refreshLimits()
    expect(ingestLimits()).toEqual({ ...inherited, errors: 50 })
    fallSilent()
    await refreshLimits()
    expect(ingestLimits()).toEqual({ ...inherited, errors: 50 })
    // A studio from before these two limits.
    answer({ maxConcurrentReviews: 8 })
    await refreshLimits()
    expect(ingestLimits()).toEqual(inherited)
  })
})

describe('limitsReport', () => {
  test('says who set each limit and what it falls back to', async () => {
    answer({ maxConcurrentReviews: 8 })
    const { maxConcurrentReviews: cap, errorRetentionDays: errors } = await limitsReport({
      ERROR_EVENT_RETENTION_DAYS: String(whiskersEnvConfig.telemetry.errorEventRetentionDays),
    })
    const fallback = whiskersEnvConfig.review.maxConcurrentReviews
    expect(cap).toEqual({ value: 8, source: 'console', variable: null, fallback })
    expect(errors).toMatchObject({ source: 'env', variable: 'ERROR_EVENT_RETENTION_DAYS' })
    expect(errors.value).toBe(errors.fallback)
  })
})
