import { describe, expect, test } from 'bun:test'
import type { TriageRecord } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import type { IssuePages } from '../types'
import { goesOnWithin, isFlooded, issuesOf, joinedSource, ownedIssueIds } from './issues'
import { sourceStateOf } from './sources'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const NOW = new Date(Date.UTC(2026, 9, 5, 12, 0))
const ago = (ms: number) => new Date(NOW.getTime() - ms)

const issue = (id: string, seenAgo: number, firstAgo = seenAgo) =>
  ({ id, lastSeen: ago(seenAgo), firstSeen: ago(firstAgo) }) as WhiskersIssue

function list(issues: WhiskersIssue[], nextCursor: string | null = null): IssuePages {
  return { pages: [{ issues, nextCursor, total: 148 }], pageParams: [null] }
}

describe('goesOnWithin', () => {
  test('a list read to its end goes on for nothing, however recent', () => {
    expect(goesOnWithin(undefined, 'lastSeen', DAY_MS, NOW)).toBe(false)
    expect(goesOnWithin(list([issue('a', 1)]), 'lastSeen', DAY_MS, NOW)).toBe(false)
  })

  test('past a full page there may be more, unless its last row is already too old', () => {
    const page = list([issue('a', 0), issue('b', 2 * DAY_MS)], 'next')
    expect(goesOnWithin(page, 'lastSeen', 7 * DAY_MS, NOW)).toBe(true)
    expect(goesOnWithin(page, 'lastSeen', DAY_MS, NOW)).toBe(false)
  })
})

describe('isFlooded', () => {
  const Weeks = 30 * DAY_MS
  const stillActive = list([issue('a', 0, Weeks), issue('b', 2 * DAY_MS, Weeks)], 'next')
  const none = { regressed: list([]), returned: list([]), newest: list([]) }

  test('hundreds of old issues that keep happening still let the inbox be done', () => {
    const newest = list([issue('c', 0, DAY_MS), issue('d', 0, 8 * DAY_MS)], 'next')
    expect(isFlooded({ page: stillActive, ...none, newest }, NOW)).toBe(false)
  })

  test('more new issues in a week than a page holds, or more that came back, are a lower bound', () => {
    const full = list([issue('c', 0, DAY_MS), issue('d', HOUR_MS, 2 * DAY_MS)], 'next')
    expect(isFlooded({ page: stillActive, ...none, newest: full }, NOW)).toBe(true)
    expect(isFlooded({ page: stillActive, ...none, regressed: full }, NOW)).toBe(true)
    expect(isFlooded({ page: stillActive, ...none, returned: full }, NOW)).toBe(true)
  })

  test('so are more issues in the last hour than a page holds: any of the rest may spike', () => {
    const page = list([issue('a', 0, Weeks), issue('b', HOUR_MS / 2, Weeks)], 'next')
    expect(isFlooded({ page, ...none }, NOW)).toBe(true)
  })
})

describe('issuesOf', () => {
  test('an issue two lists hold is one row, as the first of them has it', () => {
    const first = issue('a', 1)
    const rows = issuesOf(
      list([first, issue('b', 2)]),
      list([issue('a', 9), issue('c', 3)]),
      undefined,
    )
    expect(rows.map((row) => row.id)).toEqual(['a', 'b', 'c'])
    expect(rows[0]).toBe(first)
  })
})

describe('ownedIssueIds', () => {
  const record = (itemRef: string, patch: Partial<TriageRecord> = {}): TriageRecord => ({
    scope: 'project:1',
    itemKind: 'issue',
    itemRef,
    status: 'open',
    assigneeUserId: 'me',
    snoozedUntil: null,
    note: null,
    updatedAt: NOW,
    ...patch,
  })

  test('only issues, only mine', () => {
    const records = [
      record('b'),
      record('a', { updatedAt: ago(DAY_MS) }),
      record('theirs', { assigneeUserId: 'ana' }),
      record('nobody', { assigneeUserId: null }),
      record('#12', { itemKind: 'review' }),
    ]
    expect(ownedIssueIds(records, 'me')).toEqual(['a', 'b'])
    expect(ownedIssueIds(records, undefined)).toEqual([])
  })

  test('a decision on one of them asks for the same ones again, not for a new list', () => {
    const before = [record('a', { updatedAt: ago(DAY_MS) }), record('b')]
    const after = [record('a', { updatedAt: NOW }), record('b', { updatedAt: ago(DAY_MS) })]
    expect(ownedIssueIds(after, 'me')).toEqual(ownedIssueIds(before, 'me'))
  })

  test('more than one request carries drops the ones resolved longest ago, never an open one', () => {
    const resolved = Array.from({ length: 130 }, (_, index) =>
      record(`r${String(index).padStart(3, '0')}`, {
        status: 'resolved',
        updatedAt: ago(index * HOUR_MS),
      }),
    )
    const ids = ownedIssueIds([...resolved, record('open', { updatedAt: ago(90 * DAY_MS) })], 'me')
    expect([ids.length, ids[0], ids.at(-1)]).toEqual([100, 'open', 'r098'])
  })
})

describe('joinedSource', () => {
  const answered = { data: [], error: null, dataUpdatedAt: 9 }
  const stateOf = (...queries: Parameters<typeof joinedSource>[0]) =>
    sourceStateOf(joinedSource(queries))

  test('reads that belong together are as good as the worst of them', () => {
    const waiting = { data: undefined, error: null, dataUpdatedAt: 0 }
    expect(stateOf(answered).status).toBe('ready')
    expect(stateOf(answered, waiting).status).toBe('pending')
    expect(stateOf(answered, { ...waiting, error: new Error('502') }).status).toBe('missing')
  })

  test('and as old as the oldest', () => {
    const old = { ...answered, dataUpdatedAt: 4, error: new Error('502') }
    expect(stateOf(answered, old)).toEqual({ status: 'stale', answeredAt: 4 })
  })
})
