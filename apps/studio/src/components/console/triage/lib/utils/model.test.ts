import { describe, expect, test } from 'bun:test'
import {
  type BeyondIssues,
  type CountSource,
  CUT_NOTES,
  type SourceState,
  type SourceStatus,
} from '../../../shared/console-data'
import {
  AT,
  issueRow,
  itemsOf,
  patternRow,
  pullRow,
  recordsOf,
  ruleRow,
} from '../../../shared/console-fixtures'
import { resolveScope, UNSCOPED } from '../../../shared/console-scope'
import type { TriageEntries, TriageRequest } from '../types'
import { bucketEntries, entriesOf } from './entries'
import { settledOf, triageModelOf } from './model'
import { notHereNote } from './words'

const ITEMS = itemsOf({
  waiting: [issueRow({ id: 'a' }), issueRow({ id: 'b', title: 'RangeError in pricing' })],
  pulls: [pullRow()],
  patterns: [patternRow()],
  rules: [ruleRow()],
})
const NAMES: CountSource[] = [
  'issues',
  'held',
  'reviews',
  'heldReviews',
  'logs',
  'alerts',
  'decisions',
  'projects',
  'viewer',
]
const READY = { status: 'ready', answeredAt: 1 } as const
const ANSWERED = Object.fromEntries(NAMES.map((name) => [name, READY])) as Record<
  CountSource,
  SourceState
>
const without = (name: CountSource, status: SourceStatus = 'missing') => ({
  sources: { ...ANSWERED, [name]: { status, answeredAt: 0 } },
})
const beyondOf = (count: number | null): BeyondIssues => ({
  count,
  hasRegressions: count !== 0,
  hasMore: count !== 0,
  isLoading: false,
  isError: false,
  read: () => undefined,
})

function modelOf(
  asked: Partial<TriageRequest['search']> & { words?: string; bucket?: 'assigned' } = {},
  patch: Partial<TriageEntries> = {},
) {
  const { words = '', bucket = 'inbox', ...search } = asked
  const all: TriageEntries = {
    scope: UNSCOPED,
    canCountAlerts: true,
    entries: bucketEntries(entriesOf(ITEMS, recordsOf(), UNSCOPED, AT), {
      bucket: 'inbox',
      viewerId: undefined,
    }),
    follow: (entry) => ({ entry, isDealtWith: false }),
    beyond: beyondOf(0),
    sources: ANSWERED,
    goneCount: 0,
    hasHistory: false,
    ...patch,
  }
  return triageModelOf(all, { bucket, search, words })
}

const exactly = (count: number) => ({ count, isFloor: false })
const atLeast = (count: number) => ({ count, isFloor: true })

describe('how many', () => {
  test('of everything, and of each kind on its tab', () => {
    const { counts } = modelOf()
    expect(counts).toEqual({
      kinds: { errors: exactly(2), reviews: exactly(1), logs: exactly(1), alerts: exactly(1) },
      total: 5,
      isFloor: false,
    })
  })

  test('a tab counts its own, and the tabs keep their numbers', () => {
    const { counts, entries } = modelOf({ filter: 'reviews' })
    expect(counts.total).toBe(1)
    expect(entries.map(({ item }) => item.kind)).toEqual(['review'])
    expect(counts.kinds.errors).toEqual(exactly(2))
  })

  test('issues that wait but were not read are counted, and there is a way to them', () => {
    const { counts, beyond } = modelOf({}, { beyond: beyondOf(40) })
    expect(counts.total).toBe(45)
    expect(counts.kinds.errors).toEqual(exactly(42))
    expect(beyond.hasMore).toBe(true)
  })

  test('but not under a tab they cannot be on', () => {
    const { counts, beyond } = modelOf({ filter: 'logs' }, { beyond: beyondOf(40) })
    expect(counts.total).toBe(1)
    expect(beyond.hasMore).toBe(false)
  })

  test('words are looked for in what was read, so more of them may be there', () => {
    const all = { beyond: beyondOf(40) }
    expect(modelOf({ words: 'pricing' }, all).counts).toMatchObject({ total: 1, isFloor: true })
    expect(modelOf({ words: 'pricing' }).counts).toMatchObject({ total: 1, isFloor: false })
  })

  test('a worker that cannot say how many: the least it can be, here and on the tab', () => {
    const { counts } = modelOf({}, { beyond: beyondOf(null) })
    expect(counts).toMatchObject({ total: 5, isFloor: true })
    expect(counts.kinds).toMatchObject({ errors: atLeast(2), reviews: exactly(1) })
  })

  test('a kind there is none of says so, unless some of it was not read', () => {
    const none = exactly(0)
    const { kinds } = modelOf({}, { entries: [] }).counts
    expect(kinds).toEqual({ errors: none, reviews: none, logs: none, alerts: none })
    const cut = { ...ANSWERED, logs: { ...READY, isCut: true } }
    expect(modelOf({}, { entries: [], sources: cut }).counts.kinds.logs).toBeUndefined()
  })
})

describe('what is not known is not a number', () => {
  test('a list that failed takes the total with it, and its own tab', () => {
    const { counts, gaps } = modelOf({}, without('logs'))
    expect(counts.total).toBeNull()
    expect(counts.kinds).toEqual({ errors: exactly(2), reviews: exactly(1), alerts: exactly(1) })
    expect(gaps.missing).toEqual(['logs'])
  })

  test('a tab whose own list answered is whole', () => {
    const { counts, gaps } = modelOf({ filter: 'reviews' }, without('logs'))
    expect(counts.total).toBe(1)
    expect(gaps).toEqual({ missing: [], waiting: [] })
  })

  test('without the decisions nothing is', () => {
    const { counts } = modelOf({}, without('decisions', 'pending'))
    expect(counts).toMatchObject({ kinds: {}, total: null })
  })

  test('in a scope the projects have to be known first', () => {
    const scope = resolveScope('acme/web', [])
    expect(modelOf({}, { scope, ...without('projects') }).gaps.missing).toEqual(['projects'])
    expect(modelOf({}, without('projects')).gaps.missing).toEqual([])
  })
})

describe('what a list leaves out', () => {
  test('is said, with the count as the least it can be', () => {
    const logs = { ...READY, isCut: true }
    const { notes, counts } = modelOf({}, { sources: { ...ANSWERED, logs } })
    expect(notes).toEqual([CUT_NOTES.logs ?? ''])
    expect(counts).toMatchObject({ total: 5, isFloor: true })
    expect(modelOf({ filter: 'errors' }, { sources: { ...ANSWERED, logs } }).notes).toEqual([])
  })

  test('decisions about things that are gone are counted in words', () => {
    const { notes } = modelOf({ done: 1 }, { goneCount: 2 })
    expect(notes).toEqual([
      '2 more decisions were about something closed, deleted or no longer logged.',
    ])
  })
})

test('an item that is not here was dealt with, unless there is more than what is loaded', () => {
  const cut = { sources: { ...ANSWERED, reviews: { ...READY, isCut: true } } }
  const noteWith = (patch: Partial<TriageEntries>) => notHereNote(modelOf({}, patch))
  expect(noteWith({})).toEndWith('is not in this list. Somebody may have dealt with it.')
  for (const patch of [
    without('issues'),
    cut,
    { beyond: beyondOf(4) },
    { beyond: beyondOf(null) },
  ]) {
    expect(noteWith(patch)).toEndWith('is not among what is loaded here.')
  }
})

describe('what the address asks', () => {
  test('"Show done" has no alerts, and asks for every issue that was decided', () => {
    const asked = modelOf({ done: 1, filter: 'alerts' }, without('held'))
    expect(asked).toMatchObject({ isDone: true, filter: undefined })
    expect(asked.gaps.missing).toEqual([])
  })

  test('another tab, another scope or what was done is another list', () => {
    const scope = resolveScope('acme/web', [])
    const views = [
      modelOf(),
      modelOf({ filter: 'reviews' }),
      modelOf({ done: 1 }),
      modelOf({}, { scope }),
      modelOf({}, { scope: resolveScope(null, [], 'acme') }),
    ].map(({ view }) => view)
    expect(new Set(views).size).toBe(views.length)
    expect(modelOf({ words: 'cart' }).view).toBe(modelOf().view)
  })

  test('what is assigned is asked for by itself', () => {
    const missing = (name: CountSource) =>
      modelOf({ bucket: 'assigned' }, without(name)).gaps.missing
    expect([...missing('issues'), ...missing('reviews')]).toEqual([])
    expect(missing('held')).toEqual(['held'])
    expect(missing('heldReviews')).toEqual(['heldReviews'])
  })
})

describe('an empty list', () => {
  const nothing = { entries: [], beyond: beyondOf(0) }

  test('has nothing before a tab or words are picked', () => {
    expect(modelOf().isEmpty).toBe(false)
    expect(modelOf({}, nothing).isEmpty).toBe(true)
    expect(modelOf({ done: 1 }, nothing).isEmpty).toBe(true)
    expect(modelOf({ filter: 'logs' }, nothing).isEmpty).toBe(false)
    expect(modelOf({ words: 'x' }, nothing).isEmpty).toBe(false)
  })

  test('is not one that did not load, was cut short or has more behind it', () => {
    const cut = { sources: { ...ANSWERED, logs: { ...READY, isCut: true } } }
    for (const patch of [
      without('logs'),
      without('logs', 'pending'),
      cut,
      { beyond: beyondOf(4) },
    ]) {
      expect(modelOf({}, { ...nothing, ...patch }).isEmpty).toBe(false)
    }
  })

  test('is not settled before it is known whether anything ever arrived', () => {
    const empty = modelOf({}, nothing)
    expect(settledOf(empty, undefined)).toEqual({
      isSettled: false,
      isEmpty: false,
      isFresh: false,
    })
    expect(settledOf(empty, true)).toEqual({ isSettled: true, isEmpty: true, isFresh: true })
    expect(settledOf(empty, false)).toEqual({ isSettled: true, isEmpty: true, isFresh: false })
  })

  test('is the only one that asks: rows are there while that is not known', () => {
    expect(settledOf(modelOf(), undefined)).toMatchObject({ isSettled: true, isFresh: false })
    const waiting = modelOf({}, { ...nothing, ...without('logs', 'pending') })
    expect(settledOf(waiting, true)).toMatchObject({ isSettled: false, isFresh: false })
  })

  test('is not a deleted project, whose page says so', () => {
    const scope = resolveScope('project:99', [])
    expect(scope.isGone).toBe(true)
    expect(modelOf({}, { ...nothing, scope }).isEmpty).toBe(false)
  })
})
