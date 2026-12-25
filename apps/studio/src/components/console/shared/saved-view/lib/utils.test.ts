import { describe, expect, test } from 'bun:test'
import type { SavedQuery } from '@/integrations/studio-api'
import type { ViewParams } from './types'
import {
  defaultTeamOf,
  describeView,
  isSameView,
  paramsOf,
  scopeOwnerOf,
  viewParamsOf,
} from './utils'

const projectName = (id: string) => (id === '7' ? 'checkout-api' : `Project ${id}`)

describe('viewParamsOf', () => {
  test('keeps every filter that is on, and says out loud when nothing narrows the scope', () => {
    const on = {
      status: 'resolved',
      q: 'timeout',
      environment: 'production',
      release: 'web@2.1.0',
      mine: '1',
      sort: 'users',
    }
    const search = { ...on, service: undefined, live: false, saved: 'old' }
    expect(viewParamsOf(search, {})).toEqual({ ...on, scope: null, org: null })
    const place = { scope: 'acme-labs/checkout', org: 'acme-labs' }
    expect(viewParamsOf({ ...search, scope: 'stale', org: 'old' }, place)).toMatchObject(place)
  })
})

describe('isSameView', () => {
  const saved = { q: 'timeout', levels: ['error'], scope: null, org: null }
  /** As the log page: it names every key it knows, and `tab` is what `levels` used to be. */
  const read = ({ tab, levels, q }: ViewParams): ViewParams => ({
    tab: undefined,
    levels: tab === 1 ? ['fatal', 'error'] : levels,
    q,
  })

  test('the order filters were set in does not make it a different view', () => {
    const sameLater = { org: null, scope: null, levels: ['error'], q: 'timeout' }
    expect(isSameView(saved, sameLater, read)).toBe(true)
    expect(isSameView(saved, { ...saved, q: 'timeouts' }, read)).toBe(false)
    expect(isSameView(saved, { ...saved, scope: 'acme-labs/checkout' }, read)).toBe(false)
    expect(isSameView(saved, { ...saved, org: 'acme-labs' }, read)).toBe(false)
  })

  test('a view saved before scopes were kept is not changed by the scope it is read in', () => {
    const current = { q: 'timeout', scope: 'acme-labs/checkout', org: 'acme-labs' }
    expect(isSameView({ q: 'timeout' }, current, read)).toBe(true)
  })

  test('a view that kept its filters in columns is not changed by opening it', () => {
    const old = paramsOf({ params: {}, tab: 1, query: 'timeout', service: null } as SavedQuery)
    const opened = read(old)
    const place = { scope: 'acme-labs/checkout' }
    expect(isSameView(old, viewParamsOf(opened, place), read)).toBe(true)
    expect(isSameView(old, viewParamsOf({ ...opened, q: 'time' }, {}), read)).toBe(false)
  })
})

describe('describeView', () => {
  test('an issue view says every filter it was saved with', () => {
    expect(
      describeView(
        'issues',
        {
          status: undefined,
          q: 'crash',
          environment: 'production',
          release: 'web@2.1.0',
          mine: '1',
          sort: 'events',
          scope: 'acme-labs/checkout',
        },
        projectName,
      ),
    ).toBe(
      'Issues: unresolved, assigned to you, in production, release web@2.1.0, “crash”, most events first, in acme-labs/checkout',
    )
  })

  test('a log view says its range even when the address did not', () => {
    expect(
      describeView(
        'live-logs',
        { levels: ['error', 'fatal'], attrs: { region: 'eu' }, service: 'api', range: '6h' },
        projectName,
      ),
    ).toBe('Live logs: error and fatal, service api, region = eu, last 6 hours')
    expect(describeView('live-logs', { scope: null }, projectName)).toBe('Live logs: last hour')
    const organization = { scope: null, org: 'acme-labs' }
    expect(describeView('live-logs', organization, projectName)).toBe(
      'Live logs: last hour, in acme-labs',
    )
  })

  test('a trace view, and a scope that is one project', () => {
    expect(
      describeView(
        'traces',
        { errors: true, minMs: 1500, sort: 'slowest', scope: 'project:7' },
        projectName,
      ),
    ).toBe('Traces: failed, slower than 1.5s, slowest first, last 24 hours, in checkout-api')
  })

  test('a filter it has not heard of is named, not left out', () => {
    expect(describeView('issues', { status: 'all', browser: 'Safari' }, projectName)).toBe(
      'Issues: any status, browser Safari',
    )
  })
})

describe('who it is shared with', () => {
  const teams = [
    { installationId: 1, login: 'mina' },
    { installationId: 2, login: 'Acme-Labs' },
  ]

  test('the organization the console is scoped to is offered first', () => {
    const offered = (place: Parameters<typeof scopeOwnerOf>[0]) =>
      defaultTeamOf(teams, scopeOwnerOf(place))?.installationId
    expect(offered({ scope: 'acme-labs/checkout' })).toBe(2)
    expect(offered({ org: 'acme-labs' })).toBe(2)
    expect(offered({ scope: 'project:7' })).toBe(1)
    expect(defaultTeamOf([], 'acme-labs')).toBeNull()
  })
})
