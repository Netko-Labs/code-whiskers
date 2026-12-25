import { describe, expect, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import { openedFirst, projectAt, projectItems, projectsAtHand } from './project-items'
import { isNavActive } from './utils'
import { MAX_NAV_PROJECTS } from './values'

const DAY_MS = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 24, 12)

function project(id: number, daysQuiet: number | null = null): WhiskersProject {
  return {
    id: String(id),
    name: `app-${id}`,
    repository: null,
    createdAt: new Date(NOW),
    keys: [],
    issues: 0,
    lastEventAt: daysQuiet === null ? null : new Date(NOW - daysQuiet * DAY_MS),
  }
}

const many = Array.from({ length: MAX_NAV_PROJECTS + 3 }, (_, index) => project(index + 1))
const shown = many.slice(0, MAX_NAV_PROJECTS)

const litOn = (pathname: string) =>
  projectItems(shown, pathname)
    .filter((item) => isNavActive(item, pathname))
    .map((item) => item.label)

describe('the projects in the sidebar', () => {
  test("a project's own pages light its row and nothing else", () => {
    expect(litOn('/console/projects/2')).toEqual(['app-2'])
    expect(litOn('/console/projects/2/setup')).toEqual(['app-2'])
  })

  test('"All projects" stands for a project the sidebar has no row for', () => {
    expect(litOn('/console/projects/unknown')).toEqual(['All projects'])
  })

  test('the list and a new project are "All projects"', () => {
    expect(litOn('/console/projects')).toEqual(['All projects'])
    expect(litOn('/console/projects/new')).toEqual(['All projects'])
  })

  test('there is no list to open before the first project', () => {
    expect(projectItems([], '/console/projects')).toEqual([])
  })

  test('projects that did not load, or belong to others, are not shown as having none', () => {
    const items = projectItems([], '/console/projects', true)
    expect(items.map((item) => item.label)).toEqual(['All projects'])
  })
})

describe('which projects those are', () => {
  const namesOf = (projects: WhiskersProject[], opened: string[] = []) =>
    projectsAtHand(projects, opened).map(({ name }) => name)

  test('the ones that sent something last, not the oldest', () => {
    const quiet = many.map((row, index) => ({
      ...row,
      ...project(Number(row.id), index < 3 ? 40 : 0),
    }))
    expect(namesOf(quiet)).toEqual(['app-4', 'app-5', 'app-6', 'app-7', 'app-8', 'app-9'])
  })

  test('before those, the ones somebody opened here; always by name', () => {
    expect(namesOf(many, ['9', '8'])).toEqual([
      'app-1',
      'app-2',
      'app-3',
      'app-4',
      'app-8',
      'app-9',
    ])
  })

  test('two busy projects do not change places all day', () => {
    const busy = (ids: number[]) =>
      ids.map((id, index) => ({ ...project(id), lastLogAt: new Date(NOW - index * 1000) }))
    const ids = many.map(({ id }) => Number(id))
    expect(namesOf(busy(ids))).toEqual(namesOf(busy([...ids].reverse())))
  })

  test('its page and the scope both say which project somebody works with', () => {
    expect(projectAt('/console/projects/7/setup', {})).toBe('7')
    expect(projectAt('/console/issues', { scope: 'project:3' })).toBe('3')
    expect(projectAt('/console/issues', { scope: 'acme/web' })).toBeNull()
    expect(projectAt('/console/projects/new', {})).toBeNull()
    expect(openedFirst(['1', '2'], '2')).toEqual(['2', '1'])
  })
})
