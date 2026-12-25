import { describe, expect, test } from 'bun:test'
import { type CountSource, CUT_NOTES, type SourceStatus } from '../../../shared/console-data'
import { issueRow, itemOf } from '../../../shared/console-fixtures'
import { resolveScope } from '../../../shared/console-scope'
import { breakdownOf, expressionOf, headlineOf } from './attention'
import { canCountScope, gapsOf, isBlank, noteOf } from './gaps'

const NOW = new Date(Date.UTC(2026, 9, 5, 12, 0))
const minutesAgo = (minutes: number) => NOW.getTime() - minutes * 60_000
const NEW_ISSUE = itemOf({ waiting: [issueRow()] })
const CUT = CUT_NOTES.logs ?? ''

type Sources = Partial<Record<CountSource, SourceStatus>>

/** Everything answered a minute ago, except what a test says. */
function gaps(patch: Sources = {}, answeredAt = minutesAgo(1)) {
  const all: Sources = {
    issues: 'ready',
    reviews: 'ready',
    logs: 'ready',
    alerts: 'ready',
    decisions: 'ready',
    ...patch,
  }
  return gapsOf(
    Object.fromEntries(Object.entries(all).map(([name, status]) => [name, { status, answeredAt }])),
  )
}

/** Everything answered, but there are more log patterns than were read. */
function flooded(patch: Sources = {}) {
  return { ...gaps(patch), cut: CUT }
}

const WORKER_DOWN: Sources = { issues: 'missing', reviews: 'missing', logs: 'missing' }

describe('a headline that knows what it cannot see', () => {
  test('everything answered: the count stands on its own and nothing is added', () => {
    expect(headlineOf(3, gaps())).toBe('3 things need you.')
    expect(noteOf(gaps(), NOW)).toBeNull()
  })

  test('a list that failed can only hide more', () => {
    const partial = gaps({ issues: 'missing' })
    expect(headlineOf(13, partial)).toBe('At least 13 things need you.')
    expect(headlineOf(1, partial)).toBe('At least one thing needs you.')
    expect(noteOf(partial, NOW)).toEqual({ text: 'Issues did not load.', isPending: false })
  })

  test('decisions that failed can only hide what is done', () => {
    const undecided = gaps({ decisions: 'missing' })
    expect(headlineOf(21, undecided)).toBe('Up to 21 things need you.')
    expect(noteOf(undecided, NOW)?.text).toBe(
      'Decisions did not load, so done and snoozed items count too.',
    )
    expect(headlineOf(21, gaps({ decisions: 'missing', logs: 'missing' }))).toStartWith('About 21')
  })

  test('a list that goes on past what was read makes the count the least it can be', () => {
    const state = { status: 'ready', answeredAt: minutesAgo(1) } as const
    expect(gapsOf({ issues: state, logs: { ...state, isCut: true } }).cut).toBe(CUT)
    expect(gapsOf({ issues: state, logs: { ...state, isCut: true } }, ['issues']).cut).toBeNull()
    expect(headlineOf(151, flooded())).toBe('At least 151 things need you.')
    expect(headlineOf(151, flooded({ decisions: 'missing' }))).toStartWith('About 151')
    expect(noteOf(flooded(), NOW)).toBeNull()
  })

  test('and nothing among them is not nothing at all: the ring stays open', () => {
    expect(headlineOf(0, flooded())).toBe('Nothing recent needs you.')
    expect(breakdownOf([], flooded())).toBe(CUT)
    expect(expressionOf([], flooded())).toBe('idle')
  })

  test('zero is only said when everything was read', () => {
    expect(headlineOf(0, gaps())).toBe('Nothing needs you.')
    expect(headlineOf(0, gaps({ reviews: 'missing' }))).toBe('Not everything loaded.')
    expect(headlineOf(0, gaps({ reviews: 'pending' }))).toBe('Not everything loaded yet.')
    expect(breakdownOf([], gaps({ reviews: 'missing' }))).toBe('What did load has nothing for you.')
  })

  test('the whole worker silent is said once, with what to check', () => {
    const down = gaps(WORKER_DOWN)
    expect(headlineOf(0, down)).toBe('Whiskers is not answering.')
    expect(noteOf(down, NOW)?.text).toContain('WHISKERS_URL')
  })

  test('a worker that refuses studio is not called silent, and the token is named', () => {
    const refused = { ...gaps(WORKER_DOWN), outage: 'refused' } as const
    expect(headlineOf(0, refused)).toBe('Whiskers refuses studio.')
    expect(noteOf(refused, NOW)?.text).toBe('INTERNAL_TOKEN has to be the same in both apps.')
  })

  test('with an alert studio knows is firing, the line under it says who is silent', () => {
    const down = gaps(WORKER_DOWN)
    expect(headlineOf(1, down)).toBe('At least one thing needs you.')
    expect(noteOf(down, NOW, 1)?.text).toStartWith('Whiskers is not answering. This page loads')
    expect(noteOf(down, NOW, 0)?.text).not.toContain('not answering')
  })

  test('a slow list is waited for, not reported as failed', () => {
    expect(noteOf(gaps({ logs: 'pending' }), NOW)).toEqual({
      text: 'Log patterns are still loading.',
      isPending: true,
    })
  })

  test('an answer that could not be refreshed says how old it is', () => {
    const stale = gaps({ issues: 'stale' }, minutesAgo(4))
    expect(headlineOf(3, stale)).toBe('3 things need you.')
    expect(noteOf(stale, NOW)?.text).toBe('This is from 4m ago; the last refresh failed.')
  })
})

describe('a scope is counted once the projects are known', () => {
  const Pending = { data: undefined, error: null, dataUpdatedAt: 0, errorUpdateCount: 0 }
  const Failed = { ...Pending, error: new Error('502') }
  const Answered = { ...Pending, data: [], dataUpdatedAt: NOW.getTime() }
  const scopes = ['acme/api', 'project:1'].map((value) => resolveScope(value, []))

  test.each(scopes)('$value waits for them, and a failed read is not an empty scope', (scope) => {
    expect(canCountScope(scope, Pending)).toBe(false)
    expect(canCountScope(scope, Failed)).toBe(false)
    expect(canCountScope(scope, Answered)).toBe(true)
    expect(canCountScope(scope, { ...Answered, error: new Error('502') })).toBe(true)
  })

  test('everything needs no projects to be counted', () => {
    expect(canCountScope(resolveScope(null, []), Failed)).toBe(true)
  })
})

describe('a refusal is not a failure', () => {
  const Refused: Sources = { issues: 'refused', reviews: 'refused', logs: 'refused' }

  test('the worker saying no while studio answers is a person without access', () => {
    expect(gaps(Refused).isRefused).toBe(true)
    expect(gaps(WORKER_DOWN).isRefused).toBe(false)
  })

  test('both saying no is a session that ended', () => {
    expect(gaps({ ...Refused, alerts: 'refused' }).isRefused).toBe(false)
  })

  test('no access is said as such, with nothing to retry and no server to check', () => {
    const refused = gaps(Refused)
    expect(headlineOf(0, refused)).toBe('You don’t have access yet.')
    expect(breakdownOf([], refused)).toContain('members of the GitHub accounts')
    expect(noteOf(refused, NOW)).toBeNull()
  })
})

describe('the mouse', () => {
  test('closes its ring only when everything was read and nothing is left', () => {
    expect(expressionOf([], gaps())).toBe('approved')
    expect(expressionOf([], gaps({ logs: 'pending' }))).toBe('thinking')
    expect(expressionOf([], gaps({ logs: 'missing' }))).toBe('confused')
    expect(expressionOf([NEW_ISSUE], gaps({ logs: 'pending' }))).toBe('found')
  })
})

describe('an overview with nothing in it', () => {
  const retry = () => {}
  const signals = {
    attention: [],
    count: 0,
    gaps: gaps(),
    alertsFiring: 0,
    alertsArmed: 0,
    isLoading: false,
    retry,
  }
  const feed = { entries: [], isLoading: false, missing: [], retry }

  test('is one where nothing waits and nothing went on', () => {
    expect(isBlank({ signals, feed })).toBe(true)
    expect(isBlank({ signals: { ...signals, count: 1 }, feed })).toBe(false)
    expect(isBlank({ signals, feed: { ...feed, entries: [{} as never] } })).toBe(false)
  })

  test('is not one that has not answered', () => {
    const silent = { ...signals, gaps: gaps({ issues: 'missing' }) }
    expect(isBlank({ signals: silent, feed })).toBe(false)
    expect(isBlank({ signals: { ...signals, isLoading: true }, feed })).toBe(false)
    expect(isBlank({ signals, feed: { ...feed, missing: ['reviews'] } })).toBe(false)
  })
})
