import { describe, expect, test } from 'bun:test'
import type { SavedQuery } from '@/integrations/studio-api'
import { destinationOf, summaryOf } from './utils'

const saved = (patch: Partial<SavedQuery>): SavedQuery => ({
  id: 'q1',
  name: 'View',
  section: 'live-logs',
  tab: 0,
  query: null,
  service: null,
  params: {},
  createdAt: new Date(0),
  ...patch,
})

describe('destinationOf', () => {
  test('a view with params restores the whole explorer search', () => {
    const destination = destinationOf(
      saved({ params: { levels: ['error'], attrs: { region: 'eu' }, range: '6h', live: true } }),
    )
    expect(destination).toEqual({
      section: 'live-logs',
      search: { levels: ['error'], attrs: { region: 'eu' }, range: '6h', live: true },
    })
    expect(summaryOf(destination)).toBe('level:error · region:eu · last 6 hours')
  })

  test('an old view is read through its tab, search and service', () => {
    expect(destinationOf(saved({ tab: 1, query: 'timeout', service: 'api' }))).toEqual({
      section: 'live-logs',
      search: { q: 'timeout', service: 'api', levels: ['error', 'fatal'] },
    })
    expect(destinationOf(saved({ section: 'traces', tab: 2 }))).toEqual({
      section: 'traces',
      search: { sort: 'slowest' },
    })
  })

  test('an issue view comes back with every filter it was saved with', () => {
    const search = {
      status: 'resolved' as const,
      environment: 'production',
      release: 'api@1.4.0',
      mine: '1' as const,
      sort: 'users' as const,
      q: 'crash',
    }
    const destination = destinationOf(saved({ section: 'issues', query: 'crash', params: search }))
    expect(destination).toEqual({ section: 'issues', kind: 'issues', search })
    expect(summaryOf(destination)).toBe(
      'resolved · production · api@1.4.0 · assigned to me · “crash” · most users first',
    )
  })

  test('a view of regressions opens Regressions', () => {
    const destination = destinationOf(
      saved({ section: 'issues', params: { regressed: true, environment: 'staging' } }),
    )
    expect(destination).toEqual({
      section: 'issues',
      kind: 'regressions',
      search: { environment: 'staging' },
    })
    expect(summaryOf(destination)).toBe('regressions · staging')
  })

  test('an old issue view keeps its tab and its search', () => {
    expect(destinationOf(saved({ section: 'issues', tab: 2, query: 'crash' }))).toEqual({
      section: 'issues',
      kind: 'issues',
      search: { status: 'archived', q: 'crash' },
    })
  })
})
