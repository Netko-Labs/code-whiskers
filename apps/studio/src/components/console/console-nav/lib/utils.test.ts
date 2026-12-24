import { describe, expect, test } from 'bun:test'
import { IconInbox } from '@tabler/icons-react'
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
})
