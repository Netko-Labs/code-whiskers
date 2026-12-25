import { describe, expect, test } from 'bun:test'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { parseIssueEventSearch } from '../../issue-detail'
import { nextIssueSearch, parseIssueSearch, parseSavedParams, toSavedParams } from './utils'

/** What a page is handed: the router lays the parsed search over the address as it was typed. */
function searchAt(
  address: string,
  validateSearch: (input: Record<string, unknown>) => Record<string, unknown>,
) {
  const root = createRootRoute()
  const page = createRoute({ getParentRoute: () => root, path: '/', validateSearch })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: [address] }),
  })
  return router.matchRoutes(router.latestLocation).at(-1)?.search
}

describe('what the pages read from the address', () => {
  test('a value no list has is gone, whatever type the router made of it', () => {
    const odd = '/?status=nope&sort=1&q=[1,2]&environment={"a":1}&release=true&mine=yes'
    expect(searchAt(odd, parseIssueSearch)).toEqual({})
    expect(searchAt('/?event={}', parseIssueEventSearch)).toEqual({})
  })

  test('the tab of an old link opens it once and does not hold the reader there', () => {
    const opened = searchAt('/?tab=2', parseIssueSearch)
    expect(opened).toEqual({ status: 'archived' })
    expect(nextIssueSearch({ tab: 2 }, { status: 'unresolved' })).toEqual({})
  })

  test('another filter keeps the view the list was opened from, or it could not be updated', () => {
    const opened = { saved: 'q1', scope: 'acme/checkout', status: 'resolved' }
    expect(nextIssueSearch(opened, { environment: 'staging' })).toEqual({
      ...opened,
      environment: 'staging',
    } as ReturnType<typeof nextIssueSearch>)
  })

  test('a saved view keeps the filters, not the project in view or what else was there', () => {
    const search = searchAt('/?scope=project:3&utm=mail&status=archived', parseIssueSearch)
    expect(toSavedParams({ kind: 'issues', search })).toEqual({ status: 'archived' })
  })

  test.each(['issues', 'regressions'] as const)(
    'a saved view of %s opens with every filter it was saved with',
    (kind) => {
      const search = parseIssueSearch({
        ...(kind === 'issues' && { status: 'resolved' }),
        q: 'timeout',
        environment: 'staging',
        release: 'web@2',
        mine: '1',
        sort: 'users',
      })
      expect(parseSavedParams(toSavedParams({ kind, search }))).toEqual({ kind, search })
    },
  )
})
