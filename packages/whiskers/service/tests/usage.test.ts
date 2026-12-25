import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  eventTable,
  issueTable,
  logLineTable,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { deleteIssue, deleteProject, insertProject, rollUpUsage } from '../src/mutations'
import { getUsage } from '../src/queries'
import { dropStudioCache } from '../src/shared/studio/studio-client'
import { expireTelemetry, ingestLogs, ingestSpans } from '../src/telemetry'

const NOW = new Date('2026-12-20T15:30:00.000Z')
const DAY = 86_400_000
const [WEB, WORKER] = ['7', '8']
const at = (time: string) => new Date(`2026-12-${time}:00.000Z`)

const logLines = (project: string, ...times: string[]) =>
  ingestLogs(
    project,
    times.map((time) => ({ service: 's', level: 'INFO', message: 'm', timestamp: at(time) })),
  )

const reviewOn = (
  time: string,
  status: Review['status'] = 'completed',
  spent: Partial<Review> = {},
) =>
  db.insert(reviewTable).values({
    ...spent,
    owner: 'acme',
    repo: 'web',
    prNumber: 1,
    headSha: time,
    status,
    createdAt: at(time),
    completedAt: status === 'pending' ? null : at(time),
  })

async function eventOn(time: string): Promise<void> {
  const [issue] = await db
    .insert(issueTable)
    .values({ projectId: WEB, fingerprint: time, title: 't' })
    .returning()
  await db.insert(eventTable).values({
    projectId: WEB,
    issueId: issue?.id ?? '',
    message: 'm',
    payload: {},
    receivedAt: at(time),
  })
}

const logsPerDay = async (days: number, now = NOW) =>
  Object.fromEntries((await getUsage(days, now)).map((entry) => [entry.day.slice(5), entry.logs]))

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: WEB, name: 'web', publicKey: 'k'.repeat(32) })
  await insertProject({ id: WORKER, name: 'worker', publicKey: 'w'.repeat(32) })
})

describe('the first pass', () => {
  test('counts every kind of row that is still stored, by UTC day', async () => {
    await logLines(WEB, '18T23:59', '19T00:00', '20T09:00')
    await logLines(WORKER, '20T10:00')
    await ingestSpans(WEB, [
      {
        traceId: 't',
        spanId: 's',
        service: 's',
        name: 'n',
        startTime: at('19T12:00'),
        durationMs: 1,
      },
    ])
    await eventOn('18T08:00')
    await reviewOn('17T08:00')
    await rollUpUsage(NOW)
    expect(await getUsage(5, NOW)).toEqual(
      [
        { day: '2026-12-16', events: null, logs: null, spans: null, reviews: null },
        { day: '2026-12-17', events: null, logs: null, spans: null, reviews: 1 },
        { day: '2026-12-18', events: 1, logs: 1, spans: null, reviews: 0 },
        { day: '2026-12-19', events: 0, logs: 1, spans: 1, reviews: 0 },
        { day: '2026-12-20', events: 0, logs: 2, spans: 0, reviews: 0 },
      ].map((entry) => ({ ...entry, costUsd: null })),
    )
  })

  test('leaves out the day retention has already taken a part of', async () => {
    const { retentionDays } = whiskersEnvConfig.telemetry
    const cutOff = new Date(NOW.getTime() - retentionDays * DAY)
    const stored = [new Date(cutOff.getTime() + 60_000), new Date(cutOff.getTime() + DAY)]
    await db.insert(logLineTable).values(
      stored.map((timestamp) => ({
        projectId: WEB,
        service: 's',
        level: 'INFO',
        message: 'm',
        timestamp,
      })),
    )
    await rollUpUsage(NOW)
    const counts = (await getUsage(retentionDays + 1, NOW)).map((entry) => entry.logs)
    expect(counts.slice(0, 3)).toEqual([null, 1, 0])
  })
})

test('a push is a review once it was read, not while it waits nor when a newer one took over', async () => {
  await reviewOn('19T08:00', 'superseded')
  await reviewOn('19T09:00', 'failed')
  await reviewOn('18T23:00', 'pending')
  await rollUpUsage(NOW)
  const reviews = async () => (await getUsage(2, NOW)).map((entry) => entry.reviews)
  expect(await reviews()).toEqual([1, 0])

  await db
    .update(reviewTable)
    .set({ status: 'completed', completedAt: at('20T15:00') })
    .where(eq(reviewTable.status, 'pending'))
  await rollUpUsage(NOW)
  expect(await reviews()).toEqual([1, 1])
})

test('a day has a cost when every review that a model read that day has a price', async () => {
  const paid = (costUsd: number | null) => ({ inputTokens: 900, costUsd })
  await reviewOn('18T08:00', 'completed', paid(0.25))
  await reviewOn('18T09:00', 'failed', paid(0.5))
  await reviewOn('18T10:00', 'completed', { diffScope: 'docs' })
  await reviewOn('18T11:00', 'superseded', paid(4))
  await reviewOn('19T08:00', 'completed', paid(0.25))
  await reviewOn('19T09:00', 'completed', paid(null))
  await reviewOn('20T09:00', 'completed', { diffScope: 'docs' })
  expect((await getUsage(3, NOW)).map((entry) => entry.costUsd)).toEqual([0.75, null, null])
})

describe('with a retention set in the console', () => {
  const { app } = whiskersEnvConfig
  const before = { ...app }
  const studio = spyOn(globalThis, 'fetch')
  const answer = (reply: () => Response) => {
    Object.assign(app, { internalToken: 'token-for-tests', webBaseUrl: 'https://studio.test' })
    studio.mockImplementation((async () => reply()) as unknown as typeof fetch)
    dropStudioCache('reviewer')
  }
  const keepLogsFor = (days: number | null) =>
    answer(() =>
      Response.json({ settings: {}, credentials: {}, limits: { telemetryRetentionDays: days } }),
    )
  afterEach(async () => {
    // The worker remembers studio's last answer; the next test starts from the env again.
    keepLogsFor(null)
    await expireTelemetry(new Date(0))
    Object.assign(app, before)
    studio.mockRestore()
    dropStudioCache('reviewer')
  })

  test('counts as far back as rows are really kept', async () => {
    keepLogsFor(whiskersEnvConfig.telemetry.retentionDays + 30)
    await logLines(WEB, '01T10:00')
    await rollUpUsage(NOW)
    expect((await getUsage(20, NOW))[0]).toMatchObject({ day: '2026-12-01', logs: 1 })
  })
})

describe('a later pass', () => {
  test('recounts yesterday and today, and leaves older days alone', async () => {
    await logLines(WEB, '18T10:00', '19T10:00', '20T10:00')
    await rollUpUsage(NOW)
    await logLines(WEB, '18T11:00', '19T23:00', '20T16:00')
    await rollUpUsage(new Date(NOW.getTime() + 3_600_000))
    expect(await logsPerDay(3)).toEqual({ '12-18': 1, '12-19': 2, '12-20': 2 })
  })

  test('after days without the worker, starts from the last one it counted', async () => {
    await logLines(WEB, '16T10:00')
    await rollUpUsage(at('16T12:00'))
    await logLines(WEB, '16T20:00', '18T10:00')
    await rollUpUsage(NOW)
    expect(await logsPerDay(5)).toEqual({
      '12-16': 2,
      '12-17': 0,
      '12-18': 1,
      '12-19': 0,
      '12-20': 0,
    })
  })

  test('does not lower the last day it counted once retention has thinned that day out', async () => {
    const { retentionDays } = whiskersEnvConfig.telemetry
    await logLines(WEB, '19T10:00', '19T20:00')
    await rollUpUsage(at('19T21:00'))
    const backUp = new Date(at('19T12:00').getTime() + retentionDays * DAY)
    await expireTelemetry(backUp)
    await rollUpUsage(backUp)
    expect((await getUsage(retentionDays + 1, backUp))[0]).toMatchObject({
      day: '2026-12-19',
      logs: 2,
    })
  })

  test('keeps what was counted when retention or a deleted project takes the rows', async () => {
    await logLines(WEB, '19T10:00', '20T10:00')
    await rollUpUsage(NOW)
    await deleteProject(WEB)
    await rollUpUsage(NOW)
    expect(await logsPerDay(2)).toEqual({ '12-19': 1, '12-20': 1 })

    const later = new Date(NOW.getTime() + 40 * DAY)
    await expireTelemetry(later)
    await rollUpUsage(later)
    expect((await getUsage(42, later))[0]).toMatchObject({ day: '2026-12-19', logs: 1 })
  })

  test('keeps the events of a deleted issue', async () => {
    await eventOn('19T10:00')
    await rollUpUsage(NOW)
    const [issue] = await db.select().from(issueTable)
    expect(await deleteIssue({ projectId: WEB, issueId: issue?.id ?? '' })).toBe(true)
    await rollUpUsage(NOW)
    expect((await getUsage(2, NOW)).map((entry) => entry.events)).toEqual([1, 0])
  })
})
