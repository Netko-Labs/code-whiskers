import { describe, expect, test } from 'bun:test'
import { IconInbox } from '@tabler/icons-react'
import { NAV_GROUPS, RAIL_ITEMS, TAB_ITEMS } from '../../shared/console-data'
import type { ConsoleNavItem } from '../../shared/console-model'
import { isNavActive, navPath } from './utils'

const issues: ConsoleNavItem = { label: 'Issues', icon: IconInbox, to: '/console/issues' }
const project: ConsoleNavItem = {
  label: 'web',
  icon: IconInbox,
  to: '/console/projects/$projectId',
  params: { projectId: 'p1' },
}

describe('nav paths', () => {
  test('a path follows the params', () => {
    expect(navPath(issues)).toBe('/console/issues')
    expect(navPath(project)).toBe('/console/projects/p1')
  })

  test('a nested route keeps its parent active, a sibling prefix does not', () => {
    expect(isNavActive(project, '/console/projects/p1')).toBe(true)
    expect(isNavActive(project, '/console/projects/p10')).toBe(false)
    expect(isNavActive(issues, '/console/issues')).toBe(true)
  })

  const litAmong = (items: ConsoleNavItem[], pathname: string) =>
    items.filter((item) => isNavActive(item, pathname)).map(({ label }) => label)

  test('the page of a review lights Pull requests, wherever it is listed', () => {
    const everywhere = [NAV_GROUPS.flatMap((group) => group.items), RAIL_ITEMS, TAB_ITEMS]
    expect(everywhere.map((items) => litAmong(items, '/console/reviews/8f1c'))).toEqual([
      ['Pull requests'],
      ['Pull requests'],
      ['Pull requests'],
    ])
  })

  test('a phone lights Issues on its regressions, and no tab on what is under More', () => {
    expect(litAmong(TAB_ITEMS, '/console/regressions')).toEqual(['Issues'])
    expect(litAmong(TAB_ITEMS, '/console/issues/9f1c')).toEqual(['Issues'])
    expect(litAmong(TAB_ITEMS, '/console/live-logs')).toEqual([])
  })

  test('the sidebar has one row for every page of the settings', () => {
    const rows = NAV_GROUPS.flatMap((group) => group.items)
    expect(litAmong(rows, '/console/settings/github')).toEqual(['Settings'])
    expect(litAmong(rows, '/console/settings/members')).toEqual(['Members'])
  })
})
