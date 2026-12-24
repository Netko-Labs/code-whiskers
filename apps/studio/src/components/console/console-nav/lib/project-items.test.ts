import { describe, expect, test } from 'bun:test'
import { projectItems } from './project-items'
import { isNavActive } from './utils'
import { MAX_NAV_PROJECTS } from './values'

const projects = Array.from({ length: MAX_NAV_PROJECTS + 1 }, (_, index) => ({
  id: String(index + 1),
  name: `app-${index + 1}`,
}))

const litOn = (pathname: string) =>
  projectItems(projects, pathname)
    .filter((item) => isNavActive(item, pathname))
    .map((item) => item.label)

describe('the projects in the sidebar', () => {
  test("a project's own pages light its row and nothing else", () => {
    expect(litOn('/console/projects/2')).toEqual(['app-2'])
    expect(litOn('/console/projects/2/setup')).toEqual(['app-2'])
  })

  test('"All projects" stands for a project the sidebar has no row for', () => {
    expect(litOn(`/console/projects/${MAX_NAV_PROJECTS + 1}`)).toEqual(['All projects'])
  })

  test('the list and a new project are "All projects"', () => {
    expect(litOn('/console/projects')).toEqual(['All projects'])
    expect(litOn('/console/projects/new')).toEqual(['All projects'])
  })

  test('there is no list to open before the first project', () => {
    expect(projectItems([], '/console/projects')).toEqual([])
  })

  test('projects that did not load are not shown as having none', () => {
    const items = projectItems([], '/console/projects', true)
    expect(items.map((item) => item.label)).toEqual(['All projects'])
  })
})
