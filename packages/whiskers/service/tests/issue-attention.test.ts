import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  eventTable,
  IssueListQuerySchema,
  issueTable,
  TEST_EVENT_FINGERPRINT,
  TEST_EVENT_TITLE,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { insertProject } from '../src/mutations/tracker/create-project'
import { DAY_MS, HOUR_MS } from '../src/queries/tracker/constants'
import { getIssues } from '../src/queries/tracker/get-issues'

const PROJECT = '51'
const OTHER = '52'
const ago = (ms: number) => new Date(Date.now() - ms)
const LONG_KNOWN = { firstSeen: ago(60 * DAY_MS), lastSeen: ago(20 * DAY_MS) }

type NewIssue = Partial<typeof issueTable.$inferInsert>

async function open(title: string, fields: NewIssue = {}): Promise<string> {
  const [issue] = await db
    .insert(issueTable)
    .values({ projectId: PROJECT, fingerprint: title, title, ...LONG_KNOWN, ...fields })
    .returning({ id: issueTable.id })
  if (!issue) throw new Error('the issue was not stored')
  return issue.id
}

async function receive(issueId: string, count: number, receivedAt: Date) {
  await db.insert(eventTable).values(
    Array.from({ length: count }, () => ({
      projectId: PROJECT,
      issueId,
      message: 'boom',
      payload: {},
      receivedAt,
    })),
  )
}

const attention = (query: Record<string, string> = {}, projectIds?: string[]) =>
  getIssues({
    projectIds,
    query: IssueListQuerySchema.parse({ attention: 'true', ...query }),
  })

const titles = async (...asked: Parameters<typeof attention>) =>
  (await attention(...asked))?.issues.map((issue) => issue.title).sort()

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: '1'.repeat(32) })
  await insertProject({ id: OTHER, name: 'api', publicKey: '2'.repeat(32) })
})

describe('the issues that wait for a person', () => {
  test('one that came back is found behind more than a hundred that are busier', async () => {
    await open('came back', { regressedAt: ago(6 * DAY_MS), lastSeen: ago(6 * DAY_MS) })
    await db.insert(issueTable).values(
      Array.from({ length: 120 }, (_, i) => ({
        ...LONG_KNOWN,
        projectId: PROJECT,
        fingerprint: `known ${i}`,
        title: `known ${i}`,
        lastSeen: ago(i * 1_000),
      })),
    )
    expect(await attention({ limit: '100' })).toMatchObject({
      total: 1,
      nextCursor: null,
      issues: [{ title: 'came back', badges: ['regressed'] }],
    })
  })

  test('those that came back can be asked for by themselves, however many are new', async () => {
    await open('came back', { regressedAt: ago(6 * DAY_MS), lastSeen: ago(6 * DAY_MS) })
    await db.insert(issueTable).values(
      Array.from({ length: 120 }, (_, i) => ({
        projectId: PROJECT,
        fingerprint: `new ${i}`,
        title: `new ${i}`,
        firstSeen: ago(HOUR_MS),
        lastSeen: ago(i * 1_000),
      })),
    )
    const all = await attention({ limit: '100' })
    expect(all?.total).toBe(121)
    expect(all?.issues.map(({ title }) => title)).not.toContain('came back')
    expect(await attention({ limit: '100', regressed: 'true' })).toMatchObject({
      total: 1,
      issues: [{ title: 'came back' }],
    })
  })

  test('one that came back says in which release, whatever it was last seen in', async () => {
    const regressedAt = ago(2 * HOUR_MS)
    const back = await open('came back', {
      regressedAt,
      lastSeen: ago(HOUR_MS),
      lastRelease: 'web@2.2.0',
    })
    const seen = (release: string, at: Date) => ({
      projectId: PROJECT,
      issueId: back,
      message: 'boom',
      payload: {},
      release,
      receivedAt: at,
    })
    await db
      .insert(eventTable)
      .values([
        seen('web@2.0.0', ago(30 * DAY_MS)),
        seen('web@2.1.0', regressedAt),
        seen('web@2.2.0', ago(HOUR_MS)),
      ])
    await open('new', { firstSeen: ago(HOUR_MS), lastSeen: ago(HOUR_MS) })
    const rows = (await attention())?.issues.map((i) => [i.title, i.regressedRelease])
    expect(Object.fromEntries(rows ?? [])).toEqual({ 'came back': 'web@2.1.0', new: null })
  })

  test('one the archive gave back waits as well, for as long as its row says so', async () => {
    await open('back from the archive', { unarchivedAt: ago(6 * DAY_MS) })
    await open('back long ago', { unarchivedAt: ago(8 * DAY_MS) })
    await open('put away again', { unarchivedAt: ago(HOUR_MS), status: 'archived' })
    expect(await attention({ status: 'all' })).toMatchObject({
      total: 1,
      issues: [{ title: 'back from the archive', isReturned: true, badges: [] }],
    })
  })

  test('an old one that is suddenly loud counts, one that is always loud does not', async () => {
    const loud = { lastSeen: ago(60_000) }
    const suddenly = await open('suddenly loud', loud)
    await receive(suddenly, 14, ago(10 * 60_000))
    const always = await open('always loud', loud)
    await receive(always, 14, ago(10 * 60_000))
    await receive(always, 1_000, ago(3 * DAY_MS))
    const quietly = await open('a few', loud)
    await receive(quietly, 10, ago(10 * 60_000))

    const page = await attention()
    expect(page?.issues).toMatchObject([
      { title: 'suddenly loud', badges: ['spiking'], lastHourEvents: 14 },
    ])
  })

  test('every row that comes back carries the badge it is here for, and nothing with one is left out', async () => {
    await open('new', { firstSeen: ago(HOUR_MS), lastSeen: ago(HOUR_MS) })
    await open('new a week ago', { firstSeen: ago(7 * DAY_MS + HOUR_MS) })
    await open('regressed long ago', { regressedAt: ago(8 * DAY_MS) })
    const spiking = await open('spiking', { lastSeen: ago(1_000) })
    await receive(spiking, 40, ago(30 * 60_000))

    const everything = await getIssues({ query: IssueListQuerySchema.parse({ status: 'all' }) })
    const withBadge = everything?.issues.filter((issue) => issue.badges.length > 0)
    expect(await titles()).toEqual(withBadge?.map((issue) => issue.title).sort())
    expect(await titles()).toEqual(['new', 'spiking'])
  })

  test('what somebody closed waits for nobody', async () => {
    await open('resolved', { firstSeen: ago(HOUR_MS), status: 'resolved' })
    await open('archived', { firstSeen: ago(HOUR_MS), status: 'archived' })
    expect(await titles({ status: 'all' })).toEqual([])
  })

  test('the test event of the console proves a connection, it is no problem to solve', async () => {
    const fingerprint = TEST_EVENT_FINGERPRINT
    await open(TEST_EVENT_TITLE, { fingerprint, firstSeen: ago(HOUR_MS), lastSeen: ago(HOUR_MS) })
    expect(await attention()).toMatchObject({ total: 0, issues: [] })
  })

  test('pages reach all of them inside the projects asked for', async () => {
    for (let i = 0; i < 5; i += 1) await open(`new ${i}`, { firstSeen: ago(HOUR_MS) })
    await open('elsewhere', { projectId: OTHER, firstSeen: ago(HOUR_MS) })
    const seen: string[] = []
    let cursor: string | undefined
    do {
      const page = await attention({ limit: '2', ...(cursor && { cursor }) }, [PROJECT])
      expect(page?.total).toBe(5)
      seen.push(...(page?.issues.map((issue) => issue.title) ?? []))
      cursor = page?.nextCursor ?? undefined
    } while (cursor)
    expect(seen.sort()).toEqual(['new 0', 'new 1', 'new 2', 'new 3', 'new 4'])
  })
})
