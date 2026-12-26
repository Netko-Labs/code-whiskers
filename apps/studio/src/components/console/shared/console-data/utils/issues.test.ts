import { describe, expect, test } from 'bun:test'
import type { TriageRecord } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { issueRow, triageRecord } from '../../console-fixtures'
import type { IssuePages } from '../types'
import { heldIssueIds, issuesOf, waitingBeyond } from './issues'

const DAY_MS = 24 * 60 * 60 * 1000
const NOW = new Date(Date.UTC(2026, 11, 24, 12, 0))
const inDays = (days: number) => new Date(NOW.getTime() + days * DAY_MS)

const list = (...pages: WhiskersIssue[][]): IssuePages => ({
  pages: pages.map((issues, index) => ({
    issues,
    nextCursor: index < pages.length - 1 ? 'next' : null,
    total: 148,
  })),
  pageParams: pages.map(() => null),
})

test('an issue two pages hold is one row, as the first of them has it', () => {
  const first = issueRow({ id: 'a' })
  const rows = issuesOf(
    list([first, issueRow({ id: 'b' })], [issueRow({ id: 'a' }), issueRow({ id: 'c' })]),
  )
  expect(rows.map(({ id }) => id)).toEqual(['a', 'b', 'c'])
  expect(rows[0]).toBe(first)
})

describe('waitingBeyond', () => {
  test('the worker says how many wait, so the rest of them is a number', () => {
    expect(waitingBeyond(list([issueRow({ id: 'a' }), issueRow({ id: 'b' })]))).toBe(146)
    expect(waitingBeyond(undefined)).toBe(0)
  })

  test('a worker that sends every open issue counts something else: nobody knows', () => {
    expect(waitingBeyond(list([issueRow({ id: 'a' }), issueRow({ badges: [] })]))).toBeNull()
  })
})

describe('heldIssueIds', () => {
  const record = (itemRef: string, patch: Partial<TriageRecord> = {}) =>
    triageRecord({
      scope: 'project:1',
      itemKind: 'issue',
      itemRef,
      assigneeUserId: 'me',
      ...patch,
    })
  const nobodys = { assigneeUserId: null }

  test('mine as long as it is open, always in the same order', () => {
    const records = [
      record('b'),
      record('a'),
      record('theirs', { assigneeUserId: 'ana' }),
      record('done', { status: 'resolved' }),
      record('#12', { itemKind: 'review' }),
    ]
    expect(heldIssueIds(records, 'me', NOW)).toEqual(['a', 'b'])
    expect(heldIssueIds(records, undefined, NOW)).toEqual([])
  })

  test('snoozed by anybody, until the worker brought it back; before, until its time was up', () => {
    const until = { status: 'archived', archiveMode: 'until', ...nobodys } as const
    const records = [
      record('today', { ...until, archiveValue: inDays(1).toISOString() }),
      record('before', { status: 'snoozed', snoozedUntil: inDays(1), ...nobodys }),
      record('due', { ...until, archiveValue: inDays(-1).toISOString() }),
      record('over', { status: 'snoozed', snoozedUntil: inDays(-1), ...nobodys }),
      record('forever', { status: 'archived', archiveMode: 'forever', ...nobodys }),
    ]
    expect(heldIssueIds(records, 'me', NOW)).toEqual(['before', 'due', 'today'])
  })
})
