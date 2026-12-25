import { beforeEach, describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  type Event,
  eventTable,
  type IssueLifecycleBody,
  IssueListQuerySchema,
  issueTable,
  releaseTable,
  type SentryEvent,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { insertProject } from '../src/mutations/tracker/create-project'
import { ingestEvent } from '../src/mutations/tracker/ingest-event'
import { reportTransition } from '../src/mutations/tracker/report-transition'
import { setIssueLifecycle } from '../src/mutations/tracker/set-issue-lifecycle'
import { getSuspectCommits } from '../src/queries/releases/get-suspect-commits'
import { newIssueCountsOf } from '../src/queries/releases/release-reads'
import { getIssue } from '../src/queries/tracker/get-issue'
import { getIssueEvent } from '../src/queries/tracker/get-issue-event'
import { getIssues } from '../src/queries/tracker/get-issues'
import { parseStoreEvent, UNTITLED_EVENT } from '../src/tracker'

const PROJECT = '41'
const DAY = 24 * 60 * 60 * 1000
const ago = (ms: number) => new Date(Date.now() - ms)

/** Nothing repeats in it, so Postgres cannot compress it under the index limit. */
const noise = (length: number) =>
  Array.from({ length: Math.ceil(length / 64) }, (_, i) =>
    createHash('sha256').update(`${i}`).digest('hex').replaceAll(/\d/g, 'g'),
  ).join('')

const thrown = (value: string, patch: Partial<SentryEvent> = {}): SentryEvent => ({
  exception: { values: [{ type: 'Error', value }] },
  ...patch,
})

/** As an SDK would send it: serialized, then parsed by the store endpoint. */
async function send(event: Record<string, unknown>): Promise<Event> {
  const parsed = parseStoreEvent(new TextEncoder().encode(JSON.stringify(event)))
  const stored = parsed && (await ingestEvent(PROJECT, parsed))
  if (!stored) throw new Error('the event was not stored')
  return stored
}

const issues = () => db.select().from(issueTable)
const issueOf = async (issueId: string) => (await getIssue(issueId, '24h'))?.issue

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: 'a'.repeat(32) })
})

describe('no event is lost', () => {
  test('a message longer than an index entry is stored, titled and grouped', async () => {
    const message = noise(9_000)
    const first = await send(thrown(message))
    const again = await send(thrown(message))
    expect(again.issueId).toBe(first.issueId)
    expect(first.message).toBe(`Error: ${message}`)
    expect((await issues())[0]?.title.length).toBeLessThan(first.message.length)
  })

  test('a NUL and half an emoji are stored without them, and the event reads back', async () => {
    const stored = await send(
      thrown('cut\u0000 off', {
        extra: { 'row\u0000': 'abc\u0000\ud83d' },
        breadcrumbs: { values: [{ message: 'nul \u0000 here' }] },
      }),
    )
    expect(stored.message).toBe('Error: cut off')
    const detail = await getIssueEvent(stored.issueId, stored.id)
    expect(detail?.breadcrumbs[0]?.message).toBe('nul  here')
  })

  test('an event that says nothing still has a name', async () => {
    await send({ message: ' ' })
    expect(await issues()).toMatchObject([{ title: UNTITLED_EVENT, eventCount: 1 }])
  })
})

describe('one error, one issue', () => {
  test('the id in a message does not open another issue', async () => {
    await send(thrown('User 42 not found'))
    await send(thrown('User 97 not found'))
    expect(await issues()).toMatchObject([{ title: 'Error: User 42 not found', eventCount: 2 }])
  })

  test('an issue opened under the old key keeps its events; new ids share one', async () => {
    const [known] = await db
      .insert(issueTable)
      .values({ projectId: PROJECT, fingerprint: 'Error|User 42 not found', title: 'old' })
      .returning()
    const back = await send(thrown('User 42 not found'))
    const [one, other] = [await send(thrown('User 7 left')), await send(thrown('User 8 left'))]
    expect(back.issueId).toBe(known?.id as string)
    expect(one.issueId).toBe(other.issueId)
    expect(await issues()).toHaveLength(2)
  })
})

describe('releases', () => {
  test('the first release outlives the event it came with', async () => {
    const first = await send(thrown('boom', { release: 'web@1' }))
    await send(thrown('boom', { release: 'web@2' }))
    await db.delete(eventTable).where(eq(eventTable.id, first.id))
    expect(await issueOf(first.issueId)).toMatchObject({
      firstRelease: 'web@1',
      lastRelease: 'web@2',
    })
    const introduced = await newIssueCountsOf([PROJECT], ['web@1', 'web@2'])
    expect([...introduced.values()]).toEqual([{ total: 1, open: 1, errors: 1, openErrors: 1 }])
    expect((await getSuspectCommits(first.issueId))?.version).toBe('web@1')
  })

  test('it is the first one named, not the first event', async () => {
    const { issueId } = await send(thrown('boom'))
    expect(await issueOf(issueId)).toMatchObject({ firstRelease: null })
    const named = await send(thrown('boom', { release: 'web@1' }))
    await send(thrown('boom', { release: 'web@2' }))
    await db.delete(eventTable).where(eq(eventTable.id, named.id))
    expect(await issueOf(issueId)).toMatchObject({ firstRelease: 'web@1' })
  })

  test('an issue the previous worker opened keeps the release it opened with', async () => {
    const { issueId } = await send(thrown('boom', { release: 'web@1' }))
    await db.update(issueTable).set({ firstRelease: null })
    expect(await issueOf(issueId)).toMatchObject({ firstRelease: 'web@1' })
    await send(thrown('boom', { release: 'web@2' }))
    expect(await issueOf(issueId)).toMatchObject({ firstRelease: 'web@1' })
  })

  test('an old release whose first events expired does not pass for the next one', async () => {
    const { issueId } = await send(thrown('boom', { release: 'web@2' }))
    await setIssueLifecycle({
      projectId: PROJECT,
      issueIds: [issueId],
      status: 'resolved',
      resolve: { mode: 'next_release' },
    })
    await db
      .insert(releaseTable)
      .values({ projectId: PROJECT, version: 'web@1', firstSeen: ago(120 * DAY) })
    await send(thrown('boom', { release: 'web@1' }))
    expect(await issueOf(issueId)).toMatchObject({ status: 'resolved', regressedAt: null })
    await send(thrown('boom', { release: 'web@3' }))
    expect(await issueOf(issueId)).toMatchObject({ status: 'unresolved' })
  })
})

describe('regressions', () => {
  test('fixing one again does not erase that it came back', async () => {
    const { issueId } = await send(thrown('boom'))
    const decide = (status: 'resolved' | 'archived') =>
      setIssueLifecycle({ projectId: PROJECT, issueIds: [issueId], status })
    await decide('resolved')
    await send(thrown('boom'))
    const regressedAt = (await issueOf(issueId))?.regressedAt
    expect(regressedAt).toBeInstanceOf(Date)
    for (const status of ['resolved', 'archived'] as const) {
      await decide(status)
      expect(await issueOf(issueId)).toMatchObject({
        status,
        regressedAt,
        badges: ['new'],
      })
    }
  })

  test('undoing the resolve of one that came back brings the regression back too', async () => {
    const { issueId } = await send(thrown('boom'))
    const decide = (status: 'resolved' | 'unresolved') =>
      setIssueLifecycle({ projectId: PROJECT, issueIds: [issueId], status })
    await decide('resolved')
    await send(thrown('boom'))
    const before = await issueOf(issueId)
    expect(before?.badges).toContain('regressed')
    await decide('resolved')
    await decide('unresolved')
    expect(await issueOf(issueId)).toEqual(before)
  })

  test('studio hears about it again and again until it answers, always as the same event', async () => {
    const stored = await send(thrown('boom', { release: 'web@2', environment: 'production' }))
    const [posts, waits]: [unknown[], number[]] = [[], []]
    const isKnown = await reportTransition(stored, 'regressed', {
      post: async (path, body) => posts.push([path, body]) === 3,
      wait: async (ms) => void waits.push(ms),
    })
    expect(isKnown).toBe(true)
    expect(posts).toHaveLength(3)
    expect(new Set(posts.map((post) => JSON.stringify(post))).size).toBe(1)
    expect(posts[0]).toMatchObject([
      'issues/transition',
      { eventId: stored.id, at: stored.receivedAt.toISOString(), release: 'web@2' },
    ])
    expect(waits).toHaveLength(2)
  })

  test('it stops after a studio that stayed away for two minutes', async () => {
    const stored = await send(thrown('boom'))
    let waited = 0
    const isKnown = await reportTransition(stored, 'regressed', {
      post: async () => false,
      wait: async (ms) => {
        waited += ms
      },
    })
    expect(isKnown).toBe(false)
    expect(waited).toBeGreaterThanOrEqual(120_000)
  })
})

describe('an issue archived until something happens', () => {
  const archive = (issueId: string, until: IssueLifecycleBody['archive']) =>
    setIssueLifecycle({
      projectId: PROJECT,
      issueIds: [issueId],
      status: 'archived',
      archive: until,
    })
  const returned = async () => {
    const query = IssueListQuerySchema.parse({ returned: 'true' })
    return (await getIssues({ query }))?.issues.map(({ id }) => id)
  }

  test('comes back marked with the event that was one too many', async () => {
    const { issueId } = await send(thrown('boom'))
    await archive(issueId, { mode: 'events', count: 2 })
    await send(thrown('boom'))
    expect(await issueOf(issueId)).toMatchObject({ status: 'archived', isReturned: false })
    expect(await returned()).toEqual([])
    await send(thrown('boom'))
    const back = await issueOf(issueId)
    expect(back).toMatchObject({ status: 'unresolved', isReturned: true, badges: ['new'] })
    expect(back?.unarchivedAt).toBeInstanceOf(Date)
    expect(await returned()).toEqual([issueId])
  })

  test('comes back marked after its time, and after its users', async () => {
    const { issueId } = await send(thrown('boom'))
    await archive(issueId, { mode: 'until', until: ago(1) })
    await send(thrown('boom'))
    expect(await issueOf(issueId)).toMatchObject({ isReturned: true })
    await archive(issueId, { mode: 'users', count: 1 })
    expect(await issueOf(issueId)).toMatchObject({ isReturned: false })
    await send(thrown('boom', { user: { id: 'mina' } }))
    expect(await issueOf(issueId)).toMatchObject({ isReturned: true })
  })

  test('a decision takes the mark away, and undoing the decision gives it back', async () => {
    const { issueId } = await send(thrown('boom'))
    await archive(issueId, { mode: 'events', count: 1 })
    await send(thrown('boom'))
    const before = await issueOf(issueId)
    const [resolved] = await setIssueLifecycle({
      projectId: PROJECT,
      issueIds: [issueId],
      status: 'resolved',
    })
    expect(resolved).toMatchObject({ unarchivedAt: before?.unarchivedAt })
    expect(await issueOf(issueId)).toMatchObject({ isReturned: false })
    expect(await returned()).toEqual([])
    await setIssueLifecycle({ projectId: PROJECT, issueIds: [issueId], status: 'unresolved' })
    expect(await issueOf(issueId)).toEqual(before)
  })

  test('is one more open issue a week later', async () => {
    const { issueId } = await send(thrown('boom'))
    await db.update(issueTable).set({ unarchivedAt: ago(8 * DAY) })
    expect(await issueOf(issueId)).toMatchObject({ status: 'unresolved', isReturned: false })
    expect(await returned()).toEqual([])
  })
})
