import { IconBox, IconLayoutList } from '@tabler/icons-react'
import type { WhiskersProject } from '@/integrations/whiskers'
import type { ConsoleNavItem } from '../../shared/console-model'
import { isNavActive } from './utils'
import { MAX_NAV_PROJECTS } from './values'

/**
 * "All projects" also stands for a project's page while no row above it names that project, and
 * stays when the projects did not load: only a list known to be empty needs no way in.
 */
export function projectItems(
  projects: Pick<WhiskersProject, 'id' | 'name'>[],
  pathname: string,
  isUnread = false,
): ConsoleNavItem[] {
  if (projects.length === 0 && !isUnread) return []
  const rows = projects.slice(0, MAX_NAV_PROJECTS).map(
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
