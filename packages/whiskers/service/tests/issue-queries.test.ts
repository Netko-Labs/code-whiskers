import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  eventTable,
  IssueListQuerySchema,
  logLineTable,
  type SentryEvent,
  spanTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq, sql } from 'drizzle-orm'
import { insertProject } from '../src/mutations/tracker/create-project'
import { ingestEvent } from '../src/mutations/tracker/ingest-event'
import { getSuspectCommits } from '../src/queries/releases/get-suspect-commits'
import { ENVIRONMENT_LIMIT, TAG_SAMPLE_EVENTS } from '../src/queries/tracker/constants'
import { getEventEnvironments } from '../src/queries/tracker/get-event-environments'
import { getIssue } from '../src/queries/tracker/get-issue'
import { getIssueEvent } from '../src/queries/tracker/get-issue-event'
import { getIssueEvents } from '../src/queries/tracker/get-issue-events'
import { getIssues } from '../src/queries/tracker/get-issues'
import { MAX_ISSUE_TITLE, testEventOf } from '../src/tracker'

const [WEB, API, EMPTY] = ['41', '42', '43']
const TRACE = 'df936989595d46369bb3ca964e706faf'
const SECOND = 1_000

async function send(projectId: string, event: SentryEvent) {
  const stored = await ingestEvent(projectId, event)
  if (!stored) throw new Error('the event was not stored')
  return stored
}

const boom = (patch: Partial<SentryEvent> = {}): SentryEvent => ({
  exception: {
    values: [
      {
        type: 'Error',
        value: 'boom',
        stacktrace: { frames: [{ module: 'src:orders', function: 'createOrder' }] },
      },
    ],
  },
  ...patch,
})

beforeEach(async () => {
  await emptyTestDatabase(db)
  for (const [i, id] of [WEB, API, EMPTY].entries()) {
    await insertProject({ id, name: id, publicKey: `${i}`.repeat(32) })
  }
})

describe('getIssueEvents', () => {
  test('pages reach every event, and each says how many there are', async () => {
    let issueId = ''
    for (let i = 0; i < 7; i += 1) issueId = (await send(WEB, boom())).issueId
    const seen = new Set<string>()
    let cursor: string | undefined
    do {
      const page = await getIssueEvents(issueId, { cursor, limit: 3 })
      expect(page?.total).toBe(7)
      for (const event of page?.events ?? []) seen.add(event.id)
      cursor = page?.nextCursor ?? undefined
    } while (cursor)
    expect(seen.size).toBe(7)
  })

  test('a message of megabytes is listed by its start', async () => {
    const { issueId } = await send(WEB, { message: 'lorem ipsum '.repeat(100_000) })
    const page = await getIssueEvents(issueId, { limit: 10 })
    expect(page?.events[0]?.message).toHaveLength(MAX_ISSUE_TITLE)
  })
})

describe('getIssueEvent', () => {
  const traced = boom({ contexts: { trace: { trace_id: TRACE } } })

  test('without anything from its trace there is nothing to link to', async () => {
    const { issueId } = await send(WEB, traced)
    expect(await getIssueEvent(issueId, 'latest')).toMatchObject({
      traceId: TRACE,
      hasSpans: false,
      logs: [],
      totalLogs: 0,
    })
  })

  test('of a long trace it reads the lines around the error, in order', async () => {
    const { issueId, receivedAt } = await send(WEB, traced)
    const at = (seconds: number) => new Date(receivedAt.getTime() + seconds * SECOND)
    await db.insert(logLineTable).values(
      Array.from({ length: 80 }, (_, i) => ({
        projectId: API,
        service: 'api',
        level: 'INFO',
        message: `line ${i}`,
        traceId: TRACE,
        timestamp: at(i - 79),
      })),
    )
    await db.insert(spanTable).values({
      projectId: API,
      traceId: TRACE,
      spanId: 'a',
      service: 'api',
      name: 'POST /orders',
      startTime: receivedAt,
      durationMs: 12,
    })
    const event = await getIssueEvent(issueId, 'latest')
    expect(event?.hasSpans).toBe(true)
    expect(event?.totalLogs).toBe(80)
    expect(event?.logs.at(-1)?.message).toBe('line 79')
    expect(event?.logs.at(0)?.message).toBe(`line ${80 - (event?.logs.length ?? 0)}`)
  })
})

describe('getIssue', () => {
  const Hour = 3_600 * SECOND
  const Lima = 5 * 60

  test('a day in the histogram is the reader’s day, not UTC’s', async () => {
    const { issueId } = await send(WEB, boom())
    const now = new Date()
    const midnight = new Date(now.getTime() - Lima * 60 * SECOND)
    midnight.setUTCHours(Lima / 60, 0, 0, 0)
    const lastNight = new Date(midnight.getTime() - Hour)
    await db
      .update(eventTable)
      .set({ receivedAt: lastNight })
      .where(eq(eventTable.issueId, issueId))

    const { histogram = [] } = (await getIssue(issueId, '14d', Lima)) ?? {}
    expect(histogram).toHaveLength(14)
    expect(histogram.at(-1)).toEqual({ bucket: midnight, count: 0 })
    expect(histogram.at(-2)).toMatchObject({ count: 1 })
  })

  test('the last hour of the day view is the one still running', async () => {
    const { issueId } = await send(WEB, boom())
    const { histogram = [] } = (await getIssue(issueId, '24h')) ?? {}
    expect(histogram).toHaveLength(24)
    expect(histogram.at(-1)?.count).toBe(1)
  })

  test('tag values seen equally often keep the order of their names', async () => {
    const events = [
      { plan: 'pro', region: 'us', route: '/b' },
      { plan: 'free', region: 'eu', route: '/a' },
      { region: 'ap' },
      { region: 'sa', route: '/c' },
    ]
    let issueId = ''
    for (const tags of events) issueId = (await send(WEB, boom({ tags }))).issueId
    const { tags = [] } = (await getIssue(issueId, '24h')) ?? {}
    expect(tags.map(({ key, values }) => [key, ...values.map(({ value }) => value)])).toEqual([
      ['region', 'ap', 'eu', 'sa', 'us'],
      ['route', '/a', '/b', '/c'],
      ['plan', 'free', 'pro'],
    ])
  })

  test('tags are read off the newest events, and what is older is not opened for them', async () => {
    const { issueId } = await send(WEB, boom({ tags: { plan: 'pro' } }))
    await db.execute(sql`
      insert into event (id, project_id, issue_id, message, payload, received_at)
      select gen_random_uuid(), project_id, issue_id, message, payload,
        received_at + n * interval '1 second'
      from event, generate_series(1, ${TAG_SAMPLE_EVENTS}) n where issue_id = ${issueId}`)
    // No query that opens this one comes back.
    await db.execute(sql`
      update event set payload = to_jsonb('no json'::text)
      where received_at = (select min(received_at) from event where issue_id = ${issueId})`)
    expect((await getIssue(issueId, '24h'))?.tags).toEqual([
      { key: 'plan', values: [{ value: 'pro', count: TAG_SAMPLE_EVENTS }] },
    ])
  })
})

describe('an event from before ingest dropped what jsonb refuses', () => {
  /** The driver keeps a payload as text, so Postgres only sees what is in it when it is read back. */
  const store = (issueId: string, extra: string) =>
    db.insert(eventTable).values({
      projectId: WEB,
      issueId,
      message: 'Error: boom',
      payload: { ...boom({ tags: { plan: 'free' } }), extra },
    })

  test.each([
    ['a NUL', 'cut\u0000 off'],
    ['half an emoji', 'cut \ud83d'],
  ])('%s in it does not take the page or its commits down', async (_, extra) => {
    const { issueId } = await send(WEB, boom({ release: 'web@1', tags: { plan: 'pro' } }))
    await store(issueId, extra)
    expect(await getIssue(issueId, '24h')).toMatchObject({ issue: { id: issueId } })
    expect(await getSuspectCommits(issueId)).toMatchObject({ version: 'web@1' })
  })

  test('its tags are missing, the other events still count', async () => {
    const { issueId } = await send(WEB, boom({ tags: { plan: 'pro' } }))
    await store(issueId, 'cut \ud83d')
    expect((await getIssue(issueId, '24h'))?.tags).toEqual([
      { key: 'plan', values: [{ value: 'pro', count: 1 }] },
    ])
  })

  test('a text that only spells the escape out is no such event', async () => {
    const { issueId } = await send(WEB, boom({ tags: { plan: 'pro' } }))
    await store(issueId, String.raw`bad escape "\u0000" in C:\udev`)
    expect((await getIssue(issueId, '24h'))?.tags).toEqual([
      {
        key: 'plan',
        values: [
          { value: 'free', count: 1 },
          { value: 'pro', count: 1 },
        ],
      },
    ])
  })
})

describe('getEventEnvironments', () => {
  beforeEach(async () => {
    await send(WEB, boom({ environment: 'production', release: 'web@1' }))
    await send(WEB, boom({ environment: 'staging', release: 'web@1' }))
    await send(WEB, boom({ environment: 'production' }))
    await send(API, boom({ environment: 'preview' }))
    await send(API, boom())
  })

  const named = async (projectIds?: string[]) =>
    (await getEventEnvironments(projectIds)).environments

  test('names each one once, with or without a release', async () => {
    expect(await named()).toEqual(['preview', 'production', 'staging'])
  })

  test('stays inside the projects asked for', async () => {
    expect(await named([WEB])).toEqual(['production', 'staging'])
    expect(await named([API, EMPTY])).toEqual(['preview'])
    expect(await getEventEnvironments([])).toEqual({ environments: [], projects: [] })
  })

  test('a project that makes names up without end leaves room for the others', async () => {
    await db.execute(sql`
      insert into event (id, issue_id, project_id, message, payload, received_at, environment)
      select gen_random_uuid(), issue_id, project_id, message, payload, received_at, 'made-up-' || n
      from event, generate_series(1, ${ENVIRONMENT_LIMIT + 1}) n where environment = 'staging'`)
    const { environments, projects } = await getEventEnvironments()
    expect(environments.length).toBeLessThanOrEqual(ENVIRONMENT_LIMIT)
    expect(environments).toContain('preview')
    // Its own list would end somewhere in the middle: whoever compares with it is told nothing.
    expect(projects.map(({ projectId }) => projectId).sort()).toEqual([API, EMPTY])
  })

  const byProject = async () => {
    const { projects } = await getEventEnvironments()
    return projects.sort((a, b) => a.projectId.localeCompare(b.projectId))
  }

  test('says of each project what its own events name, and whether some name nothing', async () => {
    const reported = (environments: string[]) => ({ environments, appEnvironments: environments })
    expect(await byProject()).toEqual([
      { projectId: WEB, ...reported(['production', 'staging']), hasUnnamed: false },
      { projectId: API, ...reported(['preview']), hasUnnamed: true },
      { projectId: EMPTY, ...reported([]), hasUnnamed: false },
    ])
  })

  test('an app is not said to report what only the console’s own test event names', async () => {
    for (const id of [WEB, API, EMPTY]) await ingestEvent(id, testEventOf(new Date()))
    await send(API, boom({ environment: 'test' }))
    expect(await byProject()).toMatchObject([
      {
        environments: ['production', 'staging', 'test'],
        appEnvironments: ['production', 'staging'],
      },
      { environments: ['preview', 'test'], appEnvironments: ['preview', 'test'] },
      { environments: ['test'], appEnvironments: [] },
    ])
    // The list of issues still narrows to it: the test event is an issue like any other.
    expect(await named([EMPTY])).toEqual(['test'])
  })
})

describe('getIssues', () => {
  const search = async (q: string, projectIds?: string[]) =>
    (await getIssues({ query: IssueListQuerySchema.parse({ q }), projectIds }))?.total

  test('a search finds an issue by where it was thrown, not only by its title', async () => {
    await send(WEB, boom())
    expect(await search('boom')).toBe(1)
    expect(await search('createorder')).toBe(1)
    expect(await search('refund')).toBe(0)
  })

  test('or by an id: what its page shows of it, or the one an SDK gave to an event', async () => {
    const [bare, dashed] = [crypto.randomUUID().replaceAll('-', ''), crypto.randomUUID()]
    const { issueId } = await send(WEB, boom({ event_id: bare }))
    await send(WEB, boom({ event_id: dashed }))
    await send(WEB, { message: 'another' })
    for (const id of [issueId, issueId.slice(0, 8), bare, dashed]) {
      expect(await search(id)).toBe(1)
      expect(await search(id, [API])).toBe(0)
    }
    expect(await search(dashed.replaceAll('-', '').toUpperCase())).toBe(1)
    expect(await search(crypto.randomUUID())).toBe(0)
  })
})
