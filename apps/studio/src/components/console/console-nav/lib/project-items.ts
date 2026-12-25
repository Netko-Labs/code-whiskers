import { IconBox, IconLayoutList } from '@tabler/icons-react'
import type { WhiskersProject } from '@/integrations/whiskers'
import { DAY_MS } from '@/shared/format-date'
import type { ConsoleNavItem } from '../../shared/console-model'
import { PROJECT_SCOPE_PREFIX } from '../../shared/console-scope'
import { lastSignalAt } from '../../shared/ring-state'
import { isNavActive } from './utils'
import { MAX_NAV_PROJECTS } from './values'

/** The project an address is about: its own page, or the one the lists are narrowed to. */
export function projectAt(pathname: string, { scope }: { scope?: string }): string | null {
  const [, area, id] = pathname.split('/').filter(Boolean)
  if (area === 'projects' && id && id !== 'new') return id
  return scope?.startsWith(PROJECT_SCOPE_PREFIX) ? scope.slice(PROJECT_SCOPE_PREFIX.length) : null
}

export const openedFirst = (opened: string[], id: string): string[] =>
  [id, ...opened.filter((other) => other !== id)].slice(0, MAX_NAV_PROJECTS)

/**
 * The ones opened here last, then those that sent something last. By the day, or a busy instance
 * would change the list every second; and by name, so that a row keeps its place in it.
 */
export function projectsAtHand(projects: WhiskersProject[], opened: string[]): WhiskersProject[] {
  const rankOf = new Map(opened.map((id, index) => [id, index]))
  const rank = ({ id }: WhiskersProject) => rankOf.get(id) ?? opened.length
  const day = (project: WhiskersProject) =>
    Math.floor((lastSignalAt(project)?.getTime() ?? 0) / DAY_MS)
  const byName = (a: WhiskersProject, b: WhiskersProject) => a.name.localeCompare(b.name)
  return [...projects]
    .sort((a, b) => rank(a) - rank(b) || day(b) - day(a) || byName(a, b))
    .slice(0, MAX_NAV_PROJECTS)
    .sort(byName)
}

/**
 * "All projects" also stands for a project's page while no row above it names that project, and
 * stays when there are more than the sidebar knows: only a list known to be empty needs no way in.
 */
export function projectItems(
  projects: Pick<WhiskersProject, 'id' | 'name'>[],
  pathname: string,
  hasOthers = false,
): ConsoleNavItem[] {
  if (projects.length === 0 && !hasOthers) return []
  const rows = projects.map(
    (project): ConsoleNavItem => ({
      label: project.name,
      icon: IconBox,
      to: '/console/projects/$projectId',
      params: { projectId: project.id },
    }),
  )
  return [
    ...rows,
    {
      label: 'All projects',
      icon: IconLayoutList,
      to: '/console/projects',
      isExact: rows.some((row) => isNavActive(row, pathname)),
    },
  ]
}
