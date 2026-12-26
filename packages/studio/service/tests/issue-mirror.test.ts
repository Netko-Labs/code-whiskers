import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { type IssueLifecycle, triageActivity, triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { isNull } from 'drizzle-orm'
import { reconcileIssueMirror, setIssueLifecycle } from '../src/mutations'
import { realtimeBus } from '../src/realtime'
import { forgetNews } from './support'
import { NETKO, signsIn } from './support/installed'

const ISSUE = '6762076c-880a-40ba-ac33-2830f16207d5'
const OTHER = 'b1d5f6f0-7a55-4c0e-9d53-2f3f8f6f7a11'
const DECIDED = new Date('2026-12-20T09:30:00.000Z')
const asked: unknown[] = []
const told: string[][] = []
let isAway = false
let refused: string | null = null
let taken: IssueLifecycle[] = []

const worker = Bun.serve({
  port: 0,
  fetch: async (request) => {
    if (isAway) return new Response('away', { status: 503 })
    const body = await request.text()
    asked.push(JSON.parse(body))
    if (refused && body.includes(refused)) return new Response('no', { status: 500 })
    return Response.json({ issues: taken })
  },
})
const unsubscribe = realtimeBus.subscribe((topics) => told.push(topics))
const before = { ...studioEnvConfig.whiskers }
Object.assign(studioEnvConfig.whiskers, { url: worker.url.href, internalToken: 'mirror-test' })

afterAll(async () => {
  Object.assign(studioEnvConfig.whiskers, before)
  await forgetNews()
  unsubscribe()
  await worker.stop(true)
})

beforeEach(async () => {
  asked.length = 0
  told.length = 0
  isAway = false
  refused = null
  taken = []
  await emptyTestDatabase(db)
  await db.insert(triageState).values({
    scope: 'project:1',
    itemKind: 'issue',
    itemRef: ISSUE,
    status: 'resolved',
    resolveMode: 'next_release',
    updatedAt: DECIDED,
  })
})

const mirroredAt = async () => (await db.select().from(triageState))[0]?.mirroredAt

describe('a decision made while whiskers was away', () => {
  test('is sent once whiskers answers, as made then, and every open console hears of it', async () => {
    expect(await reconcileIssueMirror()).toBe(1)
    expect(await reconcileIssueMirror()).toBe(0)
    expect(asked).toEqual([
      {
        projectId: '1',
        issueIds: [ISSUE],
        status: 'resolved',
        resolve: { mode: 'next_release' },
        restore: [{ issueId: ISSUE, resolvedAt: DECIDED.toISOString() }],
      },
    ])
    expect(await mirroredAt()).toBeInstanceOf(Date)
    expect(told).toEqual([['issues']])
  })

  test('keeps waiting while whiskers does not take it', async () => {
    isAway = true
    expect(await reconcileIssueMirror()).toBe(0)
    expect(await mirroredAt()).toBeNull()
    expect(told).toEqual([])
  })

  test('that whiskers refuses does not hold up the ones made after it', async () => {
    refused = ISSUE
    const later = '0b9f3c52-6c1e-4d0e-9a55-1f6f0f8b2a11'
    await db
      .insert(triageState)
      .values({ scope: 'project:1', itemKind: 'issue', itemRef: later, status: 'archived' })
    expect(await reconcileIssueMirror()).toBe(1)
    const rows = await db.select().from(triageState).where(isNull(triageState.mirroredAt))
    expect(rows.map(({ itemRef }) => itemRef)).toEqual([ISSUE])
  })

  test('that whiskers refuses is tried after twice as long each time, or as soon as it is another', async () => {
    refused = ISSUE
    const at = (seconds: number) => new Date(DECIDED.getTime() + seconds * 1000)
    for (const seconds of [30, 45, 60, 90, 120, 150, 210, 240])
      await reconcileIssueMirror(at(seconds))
    expect(asked).toHaveLength(4)

    await db.update(triageState).set({ status: 'archived', updatedAt: at(250) })
    await reconcileIssueMirror(at(260))
    expect(asked).toHaveLength(5)
    expect(asked.at(-1)).toMatchObject({ status: 'archived' })
  })
})

test('an undo reaches whiskers with what the decision held, and studio remembers its mode', async () => {
  await signsIn('mina', NETKO)
  isAway = true
  const undo = {
    scope: 'project:1',
    issueIds: [ISSUE],
    status: 'resolved' as const,
    resolve: { mode: 'next_release' as const },
    restore: [{ issueId: ISSUE, resolvedAt: DECIDED, resolvedInRelease: 'web@1' }],
  }
  expect(await setIssueLifecycle('mina', undo)).toEqual({ issues: [], mirrored: false })
  expect((await db.select().from(triageState))[0]).toMatchObject({
    status: 'resolved',
    resolveMode: 'next_release',
  })
  isAway = false
  await setIssueLifecycle('mina', undo)
  expect(asked).toMatchObject([
    {
      restore: [{ issueId: ISSUE, resolvedAt: DECIDED.toISOString(), resolvedInRelease: 'web@1' }],
    },
  ])
})

test('the timeline names the release a resolve waits for, and says now where there is none', async () => {
  await signsIn('mina', NETKO)
  const held = (id: string, resolvedInRelease: string | null): IssueLifecycle => ({
    id,
    projectId: '1',
    status: 'resolved',
    resolvedInRelease,
    resolvedAt: DECIDED,
    archivedUntil: null,
    archiveUntilEvents: null,
    archiveUntilUsers: null,
    regressedAt: null,
    eventCount: 1,
    userCount: 0,
    lastRelease: resolvedInRelease,
  })
  taken = [held(ISSUE, 'web@1'), held(OTHER, null)]
  await setIssueLifecycle('mina', {
    scope: 'project:1',
    issueIds: [ISSUE, OTHER],
    status: 'resolved',
    resolve: { mode: 'next_release' },
  })
  const entries = await db.select().from(triageActivity)
  expect(Object.fromEntries(entries.map(({ itemRef, data }) => [itemRef, data]))).toEqual({
    [ISSUE]: { mode: 'next_release', release: 'web@1' },
    [OTHER]: { mode: 'now' },
  })
})
