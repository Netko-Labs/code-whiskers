import { describe, expect, test } from 'bun:test'
import type { SavedQuery } from '@/integrations/studio-api'
import { destinationOf, groupsOf, matchesQuery, wordsFor } from './utils'

const saved = (patch: Partial<SavedQuery>): SavedQuery => ({
  id: 'q1',
  name: 'View',
  section: 'live-logs',
  tab: 0,
  query: null,
  service: null,
  params: {},
  isShared: false,
  installationId: null,
  organization: null,
  isMine: true,
  ownerName: 'Mina',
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
      search: { levels: ['error'], attrs: { region: 'eu' }, range: '6h', saved: 'q1' },
    })
  })

  test('an issue view restores every filter, not only its status and search', () => {
    const params = {
      status: 'resolved',
      q: 'crash',
      environment: 'production',
      release: 'web@2.1.0',
      sort: 'users',
      mine: '1',
      scope: 'acme-labs/checkout',
    } as const
    const view = saved({ section: 'issues', params })
    expect(destinationOf(view)).toEqual({
      section: 'issues',
      kind: 'issues',
      search: { ...params, saved: 'q1' },
    })
    expect(wordsFor(view, String)).toBe(
      'Issues: resolved, assigned to you, in production, release web@2.1.0, “crash”, most users first, in acme-labs/checkout',
    )
  })

  test('a view saved for every repository clears the scope of whoever opens it', () => {
    const { search } = destinationOf(saved({ section: 'issues', params: { scope: null } }))
    expect('scope' in search && search.scope).toBeUndefined()
    expect(Object.keys(search)).toContain('scope')
  })

  test('a view opens in the organization it was saved in, whichever its reader had picked', () => {
    const searchOf = (params: Record<string, unknown>) => destinationOf(saved({ params })).search
    expect(searchOf({ scope: null, org: 'acme-labs' })).toMatchObject({ org: 'acme-labs' })
    // From before organizations were kept: the reader's own would drop its repository.
    const older = searchOf({ scope: 'acme-labs/checkout' })
    expect(Object.keys(older)).toContain('org')
    expect(older).toMatchObject({ scope: 'acme-labs/checkout', org: undefined })
  })

  test('a view saved before scopes were kept leaves the scope alone', () => {
    const { search } = destinationOf(saved({ params: { q: 'timeout' } }))
    expect(Object.keys(search)).not.toContain('scope')
    expect(Object.keys(search)).not.toContain('org')
  })

  test('an old view is read through its tab, search and service', () => {
    expect(destinationOf(saved({ tab: 1, query: 'timeout', service: 'api' }))).toEqual({
      section: 'live-logs',
      search: { q: 'timeout', service: 'api', levels: ['fatal', 'error'], saved: 'q1' },
    })
    expect(destinationOf(saved({ section: 'traces', tab: 2 }))).toEqual({
      section: 'traces',
      search: { sort: 'slowest', saved: 'q1' },
    })
  })

  test('a view of regressions opens Regressions', () => {
    const view = saved({ section: 'issues', params: { regressed: true, environment: 'staging' } })
    expect(destinationOf(view)).toEqual({
      section: 'issues',
      kind: 'regressions',
      search: { environment: 'staging', saved: 'q1' },
    })
    expect(wordsFor(view, String)).toBe('Issues: regressions, in staging')
  })

  test('an old issue view keeps its tab and its search', () => {
    const view = saved({ section: 'issues', tab: 2, query: 'crash' })
    expect(destinationOf(view)).toEqual({
      section: 'issues',
      kind: 'issues',
      search: { status: 'archived', q: 'crash', saved: 'q1' },
    })
    expect(wordsFor(view, String)).toBe('Issues: archived, “crash”')
  })

  test('an old view is described by the filters it opens with', () => {
    expect(wordsFor(saved({ tab: 1, service: 'api' }), String)).toBe(
      'Live logs: fatal and error, service api, last hour',
    )
  })
})

describe('the list', () => {
  const views = [
    saved({ id: 'a', name: 'Checkout errors' }),
    saved({ id: 'b', name: 'Slow pages', isMine: false, ownerName: 'Teo Varga' }),
  ]

  test('separates what is yours from what a teammate shares, and drops an empty group', () => {
    expect(groupsOf(views).map((group) => [group.key, group.views.length])).toEqual([
      ['mine', 1],
      ['team', 1],
    ])
    expect(groupsOf(views.slice(0, 1)).map((group) => group.key)).toEqual(['mine'])
  })

  test('is searched by name, owner and what a view filters', () => {
    const found = (query: string) =>
      views
        .filter((view) => matchesQuery(view, 'Live logs: service api', query))
        .map((view) => view.id)
    expect(found('checkout')).toEqual(['a'])
    expect(found('teo api')).toEqual(['b'])
    expect(found('')).toEqual(['a', 'b'])
  })
})
