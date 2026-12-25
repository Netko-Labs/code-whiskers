import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import { resolveScope } from '../../console-scope'
import type { ItemSource, SourceState, SourceStatus } from '../types'
import {
  answerInScope,
  answerOf,
  countSources,
  cutNote,
  missingNote,
  missingSentence,
  sourceStateOf,
  unansweredOf,
} from './sources'

describe('sourceStateOf', () => {
  const never = { data: undefined, dataUpdatedAt: 0, errorUpdateCount: 0 }

  test('not yet, never and not for you are three different things', () => {
    expect(sourceStateOf({ ...never, error: null }).status).toBe('pending')
    expect(sourceStateOf({ ...never, error: new Error('refused to connect') }).status).toBe(
      'missing',
    )
    expect(sourceStateOf({ ...never, error: new ResponseError('no', 502) }).status).toBe('missing')
    expect(sourceStateOf({ ...never, error: new ResponseError('no', 401) }).status).toBe('refused')
  })

  test('one that failed is missing until it answers, also while it is tried again', () => {
    expect(sourceStateOf({ ...never, error: null, errorUpdateCount: 1 }).status).toBe('missing')
  })

  test('an answer from before the failure is still an answer, only an old one', () => {
    const answered = { data: [], dataUpdatedAt: 5, errorUpdateCount: 0 }
    expect(sourceStateOf({ ...answered, error: null })).toEqual({ status: 'ready', answeredAt: 5 })
    expect(sourceStateOf({ ...answered, error: new Error('gone') }).status).toBe('stale')
  })
})

describe('unansweredOf', () => {
  const at = (status: SourceStatus): SourceState => ({ status, answeredAt: 0 })
  const sources: Record<ItemSource, SourceState> = {
    issues: at('missing'),
    reviews: at('stale'),
    logs: at('pending'),
    alerts: at('refused'),
  }

  test('a refused read is missing too; an old answer is still one', () => {
    expect(unansweredOf(sources)).toEqual({ missing: ['issues', 'alerts'], waiting: ['logs'] })
  })

  test('a view that reads one list is not missing the others', () => {
    expect(unansweredOf(sources, ['reviews'])).toEqual({ missing: [], waiting: [] })
    expect(unansweredOf(sources, ['logs'])).toEqual({ missing: [], waiting: ['logs'] })
  })
})

describe('answerOf', () => {
  const rows = { data: ['a'], error: null, dataUpdatedAt: 5, errorUpdateCount: 0 }

  test('rows kept from the last question do not answer this one', () => {
    expect(sourceStateOf(answerOf({ ...rows, isPlaceholderData: true })).status).toBe('pending')
    expect(sourceStateOf(answerOf({ ...rows, isPlaceholderData: false })).status).toBe('ready')
  })
})

describe('answerInScope', () => {
  const none = { data: [], error: null, dataUpdatedAt: 5, errorUpdateCount: 0 }
  const failed = { data: undefined, error: null, dataUpdatedAt: 0, errorUpdateCount: 1 }
  const stateIn = (scope: string | null, projects: typeof none | typeof failed) =>
    sourceStateOf(answerInScope(none, resolveScope(scope, undefined), projects)).status

  test('nothing found in no project is no answer while the projects are not known', () => {
    expect(stateIn('acme/web', failed)).toBe('missing')
    expect(stateIn('acme/web', { ...failed, errorUpdateCount: 0 })).toBe('pending')
    expect(stateIn('acme/web', none)).toBe('ready')
  })

  test('one project, and everything, can be asked about without them', () => {
    expect(stateIn('project:1', failed)).toBe('ready')
    expect(stateIn(null, failed)).toBe('ready')
  })
})

describe('countSources', () => {
  test('nothing is assigned, snoozed or done until the decisions say so', () => {
    expect(countSources()).toEqual(['issues', 'reviews', 'logs', 'alerts', 'decisions'])
    expect(countSources({ lists: ['logs'] })).toEqual(['logs', 'decisions'])
  })

  test('what is mine is asked for by itself, and waits for who I am', () => {
    expect(countSources({ bucket: 'assigned' })).toEqual([
      'held',
      'heldReviews',
      'logs',
      'decisions',
      'viewer',
    ])
    expect(countSources({ bucket: 'snoozed', lists: ['issues'] })).toEqual(['held', 'decisions'])
    expect(countSources({ bucket: 'snoozed', lists: ['reviews'] })).toEqual([
      'heldReviews',
      'decisions',
    ])
  })

  test('a scope waits for its projects', () => {
    expect(countSources({ lists: ['issues'], isScoped: true })).toContain('projects')
  })
})

describe('cutNote', () => {
  const read = (isCut: boolean): SourceState => ({ status: 'ready', answeredAt: 1, isCut })

  test('says which list goes on past what was read, and only of the lists that count', () => {
    const sources = { reviews: read(true), logs: read(true), issues: read(false) }
    expect(cutNote(sources, ['reviews'])).toBe('Only the pull requests that moved last were read.')
    expect(cutNote(sources)).toBe(
      'Only the pull requests that moved last were read. Only the log patterns seen last were read.',
    )
    expect(cutNote(sources, ['issues'])).toBeNull()
  })

  test('of two reads of one list it is said once', () => {
    const sources = { reviews: read(true), heldReviews: read(true) }
    expect(cutNote(sources)).toBe('Only the pull requests that moved last were read.')
  })
})

describe('missingNote', () => {
  test('beside a count it says what the gap does to it', () => {
    expect(missingNote(['projects'])).toBe('Projects did not load.')
    expect(missingNote(['decisions'])).toBe(
      'Decisions did not load, so done and snoozed items count too.',
    )
    expect(missingNote(['issues', 'reviews', 'logs', 'decisions'])).toBe(
      'Whiskers is not answering.',
    )
  })
})

describe('missingSentence', () => {
  test('names what is missing, and calls the whole worker one thing', () => {
    expect(missingSentence(['logs'])).toBe('Log patterns did not load')
    expect(missingSentence(['issues', 'alerts'])).toBe('Issues and alerts did not load')
    expect(missingSentence(['issues', 'reviews', 'logs'])).toBe('Whiskers is not answering')
    expect(missingSentence(['held', 'heldReviews', 'logs'])).toBe('Whiskers is not answering')
  })
})
