import { describe, expect, test } from 'bun:test'
import type { WhiskersRelease } from '@/integrations/whiskers'
import { UNSCOPED } from '../../../shared/console-scope'
import type { ReleaseListSearchInput } from './types'
import {
  busiestDayOf,
  isNarrowed,
  outcomesOf,
  parseReleaseListSearch,
  projectIdsOf,
  toggled,
} from './utils'

const release = (patch: Partial<WhiskersRelease>) =>
  ({ newIssues: 0, newErrors: 0, trend: [], ...patch }) as WhiskersRelease

const parse = (search: Record<string, unknown>) =>
  parseReleaseListSearch(search as ReleaseListSearchInput)

describe('the address of the release list', () => {
  test('an address from before the page had its own route opens the same view', () => {
    expect(parse({ tab: 1, project: 7, environment: 'production,staging', q: ' web@ ' })).toEqual({
      show: 'open',
      project: '7',
      environment: 'production,staging',
      q: 'web@',
    })
    expect(isNarrowed(parse({ tab: 0 }))).toBe(false)
    expect(isNarrowed(parse({ show: 'open' }))).toBe(true)
  })

  test('an older tab leaves the address, or the list could never be widened again', () => {
    const address = { tab: 1 }
    const merged = { ...address, ...parse(address) }
    expect(merged.show).toBe('open')
    expect(parse({ ...merged, show: undefined }).show).toBeUndefined()
  })

  test('toggling a value adds it, toggling again drops it, an empty list leaves the URL', () => {
    expect(toggled(undefined, 'staging')).toBe('staging')
    expect(toggled('staging', 'production')).toBe('staging,production')
    expect(toggled('staging,production', 'staging')).toBe('production')
    expect(toggled('production', 'production')).toBeUndefined()
  })

  test('a project filter stays inside the console scope', () => {
    const scope = { ...UNSCOPED, value: 'acme/web', projectIds: ['1', '2'] }
    expect(projectIdsOf(UNSCOPED, undefined)).toBeUndefined()
    expect(projectIdsOf(UNSCOPED, '3')).toEqual(['3'])
    expect(projectIdsOf(scope, undefined)).toEqual(['1', '2'])
    expect(projectIdsOf(scope, '2,3')).toEqual(['2'])
  })
})

describe('outcomesOf', () => {
  const said = (patch: Partial<WhiskersRelease>) =>
    outcomesOf(release(patch)).map((outcome) => outcome.text)

  test('what came back leads, and what is new says how much of it is still open', () => {
    expect(said({ newIssues: 3, openNewIssues: 2, openRegressedIssues: 1 })).toEqual([
      '1 came back',
      '3 new, 2 open',
    ])
    expect(said({ newIssues: 2, openNewIssues: 2 })).toEqual(['2 new issues'])
    expect(said({ newIssues: 2, openNewIssues: 0 })).toEqual(['2 new, none open'])
    expect(said({ newIssues: 0, openNewIssues: 0 })).toEqual(['Nothing new'])
    expect(said({ newIssues: 0, openRegressedIssues: 1 })).toEqual(['1 came back'])
  })

  test('a worker that does not count open issues leaves what is new open', () => {
    expect(said({ newIssues: 1 })).toEqual(['1 new issue'])
  })
})

test('the scale is the busiest day of any release on screen', () => {
  expect(busiestDayOf([release({ trend: [1, 4] }), release({ trend: [9, 0] })])).toBe(9)
  expect(busiestDayOf([])).toBe(0)
})
