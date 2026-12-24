import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import type { ItemSource, SourceState, SourceStatus } from '../types'
import { countSources, missingNote, missingSentence, sourceStateOf, unansweredOf } from './sources'

describe('sourceStateOf', () => {
  const never = { data: undefined, dataUpdatedAt: 0 }

  test('not yet, never and not for you are three different things', () => {
    expect(sourceStateOf({ ...never, error: null }).status).toBe('pending')
    expect(sourceStateOf({ ...never, error: new Error('refused to connect') }).status).toBe(
      'missing',
    )
    expect(sourceStateOf({ ...never, error: new ResponseError('no', 502) }).status).toBe('missing')
    expect(sourceStateOf({ ...never, error: new ResponseError('no', 401) }).status).toBe('refused')
  })

  test('an answer from before the failure is still an answer, only an old one', () => {
    const answered = { data: [], dataUpdatedAt: 5 }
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

describe('countSources', () => {
  test('nothing is assigned, snoozed or done until the decisions say so', () => {
    expect(countSources({})).toEqual(['issues', 'reviews', 'logs', 'alerts', 'decisions'])
    expect(countSources({ lists: ['logs'] })).toEqual(['logs', 'decisions'])
  })

  test('a repository waits for its projects, and "assigned to me" for who that is', () => {
    expect(countSources({ lists: ['issues'], isScoped: true })).toContain('projects')
    expect(countSources({ lists: ['issues'], isMine: true })).toContain('viewer')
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
  })
})
