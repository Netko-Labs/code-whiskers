import { describe, expect, test } from 'bun:test'
import type {
  BeyondIssues,
  CountSource,
  SourceState,
  SourceStatus,
} from '../../shared/console-data'
import {
  AT,
  issueRow,
  itemsOf,
  pullRow,
  recordsOf,
  triageRecord,
} from '../../shared/console-fixtures'
import { resolveScope, UNSCOPED } from '../../shared/console-scope'
import { navCountsOf } from './nav-counts'
import type { NavCountInputs } from './types'

const ITEMS = itemsOf({
  waiting: [
    issueRow({ id: 'back', badges: ['regressed'] }),
    issueRow({ id: 'unarchived', badges: ['returned'] }),
    issueRow({ id: 'loud', badges: ['spiking'] }),
  ],
  held: [issueRow({ id: 'old', badges: [] })],
  pulls: [pullRow({ number: 1 }), pullRow({ number: 2, band: 'in_loop' })],
})

const SOURCES: CountSource[] = [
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
const ANSWERED = Object.fromEntries(
  SOURCES.map((name) => [name, { status: 'ready', answeredAt: 1 }]),
) as Record<CountSource, SourceState>

const having = (patch: Partial<Record<CountSource, SourceStatus>>) => ({
  sources: {
    ...ANSWERED,
    ...Object.fromEntries(
      Object.entries(patch).map(([name, status]) => [name, { status, answeredAt: 1 }]),
    ),
  },
})

const beyond = (count: number | null, hasRegressions = count !== 0): BeyondIssues => ({
  count,
  hasRegressions,
  hasMore: count !== 0,
  isLoading: false,
  isError: false,
  read: () => undefined,
})

const counts = (patch: Partial<NavCountInputs> = {}) =>
  navCountsOf({
    items: ITEMS,
    now: AT,
    sources: ANSWERED,
    beyond: beyond(0),
    records: new Map(),
    viewerId: 'me',
    scope: UNSCOPED,
    ...patch,
  })

describe('navCountsOf', () => {
  test('counts what waits for a person, never what there is', () => {
    expect(counts()).toEqual({
      '/console/triage/inbox': '4',
      '/console/triage/assigned': '',
      '/console/triage/snoozed': '',
      '/console/pull-requests': '1',
      '/console/issues': '3',
      '/console/regressions': '1',
    })
  })

  test('issues that wait beyond those that were read are counted', () => {
    const shown = counts({ beyond: beyond(40) })
    expect(shown['/console/triage/inbox']).toBe('44')
    expect(shown['/console/issues']).toBe('43')
  })

  test('what came back is a number once every one of them was read, and the least before', () => {
    expect(counts({ beyond: beyond(40) })['/console/regressions']).toBe('1+')
    expect(counts({ beyond: beyond(40, false) })['/console/regressions']).toBe('1')
  })

  test('a worker that cannot say how many wait: the least it can be', () => {
    const issues = { status: 'ready', answeredAt: 1, isCut: true } as const
    const shown = counts({ beyond: beyond(null), sources: { ...ANSWERED, issues } })
    expect(shown['/console/triage/inbox']).toBe('4+')
    expect(shown['/console/issues']).toBe('3+')
  })

  test('a list that goes on without saying how far makes a number the least it can be', () => {
    const cut = { status: 'ready', answeredAt: 1, isCut: true } as const
    const records = recordsOf(triageRecord({ itemRef: '#1', assigneeUserId: 'me' }))
    const shown = counts({ sources: { ...ANSWERED, reviews: cut }, records })
    expect(shown['/console/triage/inbox']).toBe('4+')
    expect(shown['/console/pull-requests']).toBe('1+')
    expect(shown['/console/issues']).toBe('3')
    expect(shown['/console/triage/assigned']).toBe('1')
    const mine = counts({ sources: { ...ANSWERED, heldReviews: cut }, records })
    expect(mine['/console/triage/assigned']).toBe('1+')
    expect(mine['/console/triage/inbox']).toBe('4')
  })

  test('the inbox adds up four lists, so with one of them out it has no number', () => {
    for (const status of ['pending', 'missing', 'refused'] as const) {
      const shown = counts(having({ logs: status }))
      expect(shown['/console/triage/inbox']).toBeUndefined()
      expect(shown['/console/issues']).toBe('3')
      expect(shown['/console/pull-requests']).toBe('1')
    }
  })

  test('without the decisions nobody knows what is assigned, snoozed or done', () => {
    expect(counts(having({ decisions: 'missing' }))).toEqual({})
    expect(counts(having({ viewer: 'pending' }))['/console/triage/assigned']).toBeUndefined()
  })

  test('an answer that could not be refreshed still counts', () => {
    expect(counts(having({ issues: 'stale' }))['/console/triage/inbox']).toBe('4')
  })

  test('a repository counts what is in it, once its projects are known', () => {
    const scope = resolveScope('acme/web', [])
    expect(counts({ scope })['/console/triage/inbox']).toBe('1')
    expect(counts({ scope, ...having({ projects: 'pending' }) })).toEqual({})
  })

  test('done leaves the inbox, and the pull request still needs somebody', () => {
    const records = recordsOf(triageRecord({ itemRef: '#1', status: 'archived', updatedAt: AT }))
    const shown = counts({ records })
    expect(shown['/console/triage/inbox']).toBe('3')
    expect(shown['/console/pull-requests']).toBe('1')
  })

  test('a snooze that ran out counts again, although nothing else happened', () => {
    const snoozedUntil = new Date(AT.getTime() + 60_000)
    const records = recordsOf(triageRecord({ itemRef: '#1', status: 'snoozed', snoozedUntil }))
    expect(counts({ records })).toMatchObject({
      '/console/triage/inbox': '3',
      '/console/triage/snoozed': '1',
    })
    expect(counts({ records, now: snoozedUntil })).toMatchObject({
      '/console/triage/inbox': '4',
      '/console/triage/snoozed': '',
    })
  })
})
