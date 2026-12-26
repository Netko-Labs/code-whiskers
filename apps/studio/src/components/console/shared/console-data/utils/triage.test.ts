import { describe, expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { ownWrite } from '@/integrations/own-writes'
import {
  type TriageRecord,
  triageKey,
  triageQuery,
  type Viewer,
  viewerQuery,
} from '@/integrations/studio-api'
import { type WhiskersIssue, whiskersIssueSchema } from '@/integrations/whiskers'
import { issueRow, pullRow, recordsOf, reviewRow, triageRecord } from '../../console-fixtures'
import type { ConsoleItem } from '../../console-model'
import { resolveScope, UNSCOPED } from '../../console-scope'
import { issueToConsoleItem, pullToConsoleItem } from './items'
import { reasonOf } from './reasons'
import {
  inBucket,
  inboxItems,
  patchTriageCache,
  readTriage,
  restoreTriageCache,
  statusFor,
} from './triage'

const NOW = new Date('2026-12-24T12:00:00.000Z')
const HOUR = 60 * 60 * 1000
const ago = (ms: number) => new Date(NOW.getTime() - ms)

function review(at: Date, band: 'needs_you' | 'ready' = 'needs_you'): ConsoleItem {
  const item = pullToConsoleItem(
    pullRow({ band, latest: reviewRow({ createdAt: at, completedAt: at }) }),
  )
  if (!item) throw new Error('a reviewed pull request is an item')
  return item
}

const issue = (patch: Partial<WhiskersIssue> = {}) => issueToConsoleItem(issueRow(patch), undefined)

const decided = (status: TriageRecord['status'], updatedAt: Date) =>
  recordsOf(triageRecord({ status, updatedAt, assigneeUserId: 'u1' }))

describe('statusFor', () => {
  test('a done review stays done until it moves again', () => {
    expect(statusFor(review(ago(2 * HOUR)), decided('archived', ago(HOUR)), NOW).done).toBe(true)
    const pushedAgain = statusFor(review(ago(HOUR / 2)), decided('archived', ago(HOUR)), NOW)
    expect(pushedAgain).toMatchObject({ done: false, assigneeUserId: 'u1' })
  })

  test('whether an issue is open is the worker’s to say, never a stale record’s', () => {
    const resolved = triageRecord({
      scope: 'project:1',
      itemKind: 'issue',
      itemRef: 'issue-1',
      status: 'resolved',
    })
    expect(statusFor(issue(), recordsOf(resolved), NOW).done).toBe(false)
    expect(statusFor(issue({ status: 'resolved' }), new Map(), NOW).done).toBe(true)
  })

  test('an issue archived until a time is snoozed, and no less while the worker has it so', () => {
    const until = (archivedUntil: Date | null) =>
      statusFor(issue({ status: 'archived', archivedUntil }), new Map(), NOW)
    expect(until(ago(-HOUR))).toMatchObject({ snoozedUntil: ago(-HOUR), done: false })
    expect(until(ago(HOUR))).toMatchObject({ snoozedUntil: ago(HOUR), done: false })
    expect(until(null)).toMatchObject({ snoozedUntil: null, done: true })
  })

  test('it says who decided and when, and nothing of somebody who was only handed it', () => {
    const by = { decidedByUserId: 'u2', decidedByName: 'Ana' }
    const status = (patch: Partial<TriageRecord>) =>
      statusFor(review(ago(2 * HOUR)), recordsOf(triageRecord({ ...by, ...patch })), NOW)
    expect(status({ status: 'archived', updatedAt: ago(HOUR) })).toMatchObject({
      decidedAt: ago(HOUR),
      decidedBy: { userId: 'u2', name: 'Ana' },
    })
    expect(status({ status: 'open' })).toMatchObject({ decidedAt: null, decidedBy: null })
  })
})

describe('an issue whose archive ran out', () => {
  /** As the worker answers it: the mark is not among the badges an older console reads. */
  const wire = {
    id: 'i1',
    projectId: '1',
    fingerprint: 'f',
    title: 'boom',
    level: 'error',
    status: 'unresolved',
    eventCount: 19,
    firstSeen: '2026-08-01T00:00:00.000Z',
    lastSeen: NOW.toISOString(),
    unarchivedAt: NOW.toISOString(),
    badges: [],
    isReturned: true,
  }
  const itemOf = (patch: object) =>
    issueToConsoleItem(whiskersIssueSchema.parse({ ...wire, ...patch }), undefined)

  test('is back in the inbox and says why', () => {
    const item = itemOf({})
    expect(inboxItems([item], new Map(), UNSCOPED, NOW)).toEqual([item])
    expect(reasonOf(item)).toBe('back from the archive · 19 events')
  })

  test('is one more open issue to a worker that does not tell, or once the week is over', () => {
    expect(itemOf({ isReturned: undefined, unarchivedAt: undefined }).isWaiting).toBe(false)
    expect(itemOf({ isReturned: false }).isWaiting).toBe(false)
  })
})

describe('inBucket', () => {
  const quiet = review(ago(HOUR), 'ready')

  test('the inbox keeps only what waits for a person; assigned keeps the rest', () => {
    const status = statusFor(quiet, decided('open', NOW), NOW)
    expect(inBucket(quiet, status, 'inbox', 'u1')).toBe(false)
    expect(inBucket(quiet, status, 'assigned', 'u1')).toBe(true)
  })

  test('done leaves every bucket', () => {
    const item = review(ago(HOUR))
    const status = statusFor(item, decided('archived', NOW), NOW)
    expect(inBucket(item, status, 'inbox', 'u1')).toBe(false)
    expect(inBucket(item, status, 'assigned', 'u1')).toBe(false)
  })

  test('what is snoozed waits in its own bucket, and is still mine', () => {
    const item = issue({ status: 'archived', archivedUntil: ago(-HOUR) })
    const status = { ...statusFor(item, new Map(), NOW), assigneeUserId: 'u1' }
    expect(inBucket(item, status, 'inbox', 'u1')).toBe(false)
    expect(inBucket(item, status, 'snoozed', 'u1')).toBe(true)
    expect(inBucket(item, status, 'assigned', 'u1')).toBe(true)
  })
})

describe('inboxItems', () => {
  const blocked = review(ago(HOUR))
  const items = [blocked, review(ago(HOUR), 'ready'), issue(), issue({ badges: [] })]
  const kinds = (...args: Parameters<typeof inboxItems>) =>
    inboxItems(...args).map(({ kind }) => kind)

  test('a scope counts what waits for someone, not every review and issue in it', () => {
    expect(kinds(items, new Map(), UNSCOPED, NOW)).toEqual(['review', 'error'])
  })

  test('what was decided, and what another organization owns, is not counted', () => {
    expect(kinds(items, decided('archived', NOW), UNSCOPED, NOW)).toEqual(['error'])
    const inOrganization = (login: string) =>
      kinds([blocked], new Map(), resolveScope(null, [], login), NOW)
    expect(inOrganization('acme')).toEqual(['review'])
    expect(inOrganization('other')).toEqual([])
  })
})

describe('patchTriageCache', () => {
  const Review = { scope: 'acme/web', itemKind: 'review', itemRef: '#7' } as const

  function decidedAfter(patch: Parameters<typeof patchTriageCache>[2]) {
    const queryClient = new QueryClient()
    queryClient.setQueryData(viewerQuery().queryKey, { id: 'me', name: 'Mina' } as Viewer)
    queryClient.setQueryData(triageQuery().queryKey, [
      ...decided('archived', ago(2 * HOUR)).values(),
    ])
    patchTriageCache(queryClient, Review, patch)
    return queryClient.getQueryData(triageQuery().queryKey)?.[0]
  }

  test('handing over a review that moved since it was put away keeps it in the inbox', () => {
    const record = decidedAfter({ assigneeUserId: 'u2' })
    expect(record).toMatchObject({ status: 'archived', assigneeUserId: 'u2' })
    expect(record?.decidedByUserId).toBeUndefined()
    const status = statusFor(
      review(ago(HOUR)),
      new Map([[triageKey(Review), record as TriageRecord]]),
      NOW,
    )
    expect(status.done).toBe(false)
  })

  test('putting it away again is a decision of now, and mine', () => {
    const record = decidedAfter({ status: 'archived' })
    expect(record?.updatedAt.getTime()).toBeGreaterThan(ago(HOUR).getTime())
    expect(record).toMatchObject({ decidedByUserId: 'me', decidedByName: 'Mina' })
  })

  test('one that was refused goes back, but not over what was decided since', async () => {
    const queryClient = new QueryClient()
    const previous = patchTriageCache(queryClient, Review, { status: 'archived' })
    const { promise, resolve } = Promise.withResolvers<void>()
    patchTriageCache(queryClient, Review, { status: 'open' })
    const undo = ownWrite([triageKey(Review)], () => promise)
    restoreTriageCache(queryClient, Review, previous)
    expect(readTriage(queryClient, Review)?.status).toBe('open')
    resolve()
    await undo
    restoreTriageCache(queryClient, Review, previous)
    expect(readTriage(queryClient, Review)).toBeUndefined()
  })
})
