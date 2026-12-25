import { describe, expect, test } from 'bun:test'
import type { WhiskersPullRequestList } from '@/integrations/whiskers'
import { pull, review } from '../../shared/review-fixtures'
import type { PullRequestListFacts } from './types'
import {
  arrivalEntry,
  arrivalsSince,
  elsewhere,
  groupsOf,
  isFiltered,
  nextPullRequestSearch,
  parsePullRequestSearch,
  pullRequestListView,
  rowsOf,
} from './utils'

const set = (search: object) =>
  Object.fromEntries(Object.entries(search).filter(([, value]) => value !== undefined))

describe('the address of the list', () => {
  test('keeps what it knows and drops what it does not', () => {
    const typed = { state: 'merged', q: ' tax ', mine: 1, verdict: 'nope', repo: 'acme/web' }
    expect(set(parsePullRequestSearch(typed))).toEqual({ state: 'merged', q: 'tax', mine: '1' })
    expect(set(parsePullRequestSearch({ state: 'open', q: '', mine: 'yes' }))).toEqual({})
  })

  test('names every key an older link can have, or the router keeps it as it was typed', () => {
    const parsed = parsePullRequestSearch({ verdict: 'approve', sort: 'age', repo: 'web' })
    expect(Object.keys(parsed)).toEqual(expect.arrayContaining(['verdict', 'sort', 'repo']))
  })

  test('changes one filter and leaves the scope and the others alone', () => {
    const next = nextPullRequestSearch({ scope: 'acme/web', state: 'closed', q: 'tax' }, { q: '' })
    expect(set(next)).toEqual({ scope: 'acme/web', state: 'closed' })
  })

  test('a tab is no filter', () => {
    expect(isFiltered({ state: 'merged' })).toBe(false)
    expect(isFiltered({ q: 'tax' })).toBe(true)
    expect(isFiltered({ mine: '1' })).toBe(true)
  })
})

describe('what there is to show', () => {
  const facts: PullRequestListFacts = {
    rowCount: 0,
    counts: { open: 0, merged: 0, closed: 0 },
    isPending: false,
    isFailed: false,
    hasRepository: true,
    isScoped: false,
    isFiltered: false,
  }
  const view = (extra: Partial<PullRequestListFacts>) => pullRequestListView({ ...facts, ...extra })

  test('the setup is only offered when nothing was reviewed anywhere', () => {
    expect(view({})).toBe('unused')
    expect(view({ isScoped: true })).toBe('empty-scope')
    expect(view({ isFiltered: true })).toBe('no-matches')
    expect(view({ counts: { open: 0, merged: 3, closed: 0 } })).toBe('empty-tab')
  })

  test('a list on screen stays through a failed refresh, and unknown is not empty', () => {
    expect(view({ rowCount: 2, isFailed: true })).toBe('rows')
    expect(view({ isFailed: true, counts: undefined })).toBe('failed')
    expect(view({ isPending: true, counts: undefined })).toBe('loading')
  })

  test('a project without a repository has no list, whatever is loaded for everything', () => {
    expect(view({ hasRepository: false, isScoped: true, isPending: true })).toBe('no-repository')
    expect(view({ hasRepository: false, isScoped: true, rowCount: 9 })).toBe('no-repository')
  })
})

const page = (ids: string[], extra: Partial<WhiskersPullRequestList> = {}) => ({
  pullRequests: ids.map((id) => pull({ id })),
  nextCursor: null,
  total: ids.length,
  counts: { open: ids.length, merged: 0, closed: 0 },
  ...extra,
})

describe('the rows', () => {
  test('one that moved between two pages is listed once', () => {
    const rows = rowsOf([page(['a', 'b']), page(['b', 'c'])])
    expect(rows.map(({ id }) => id)).toEqual(['a', 'b', 'c'])
    expect(rowsOf(undefined)).toEqual([])
  })

  test('stand in bands with the worker’s counts; an empty band is left out', () => {
    const rows = [
      pull({ id: 'a', band: 'in_loop' }),
      pull({ id: 'b', band: 'needs_you' }),
      pull({ id: 'c', band: 'in_loop' }),
    ]
    const groups = groupsOf(rows, { needs_you: 1, in_loop: 14, ready: 0, unread: 0 })
    expect(groups?.map(({ label, count, rows: own }) => [label, count, own.length])).toEqual([
      ['Needs you', 1, 1],
      ['In the loop', 14, 2],
    ])
  })

  test('are one plain list for a worker that names no bands', () => {
    expect(groupsOf([pull()], undefined)).toBeNull()
  })
})

describe('a row that changed while the page was open', () => {
  const entry = (id: string, minute: number, verdict: 'needs_changes' | 'mergeable') =>
    arrivalEntry(
      pull({
        id,
        updatedAt: new Date(minute * 60_000),
        latest: review(`r-${id}`, minute, { loopVerdict: verdict }),
      }),
    )
  const before = { question: 'open', entries: [entry('a', 5, 'needs_changes')] }
  const moved = (question: string, ...entries: ReturnType<typeof entry>[]) => [
    ...arrivalsSince(before, { question, entries }).keys(),
  ]

  test('is one with a new verdict, or one that was not there and is newer', () => {
    expect(moved('open', entry('a', 5, 'mergeable'))).toEqual(['a'])
    expect(moved('open', entry('b', 6, 'mergeable'), entry('a', 5, 'needs_changes'))).toEqual(['b'])
  })

  test('is not an older one that took a free place, nor the answer to another question', () => {
    expect(moved('open', entry('a', 5, 'needs_changes'), entry('c', 1, 'mergeable'))).toEqual([])
    expect(moved('merged', entry('b', 6, 'mergeable'))).toEqual([])
    expect(arrivalsSince(null, before).size).toBe(0)
  })
})

test('an empty tab knows where the others are', () => {
  const counts = { open: 0, merged: 2, closed: 1 }
  expect(elsewhere(counts, 'open')).toEqual([
    { state: 'merged', count: 2 },
    { state: 'closed', count: 1 },
  ])
  expect(elsewhere(counts, 'merged')).toEqual([{ state: 'closed', count: 1 }])
  expect(elsewhere(undefined, 'open')).toEqual([])
})
