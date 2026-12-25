import { useQuery } from '@tanstack/react-query'
import { useLocation } from '@tanstack/react-router'
import { useMemo } from 'react'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import type { ConsoleNavItem } from '../../../shared/console-model'
import { isInScope, useOrganizationScope } from '../../../shared/console-scope'
import { projectItems, projectsAtHand } from '../project-items'
import { useOpenedProjects } from './use-opened-projects'

/** A few of the projects, each opening its settings; the full list is one row below them. */
export function useNavProjects(): ConsoleNavItem[] {
  const { data, isError } = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const pathname = useLocation({ select: (location) => location.pathname })
  const organization = useOrganizationScope()
  const opened = useOpenedProjects()

  return useMemo(() => {
    const own = (data ?? []).filter((project) =>
      isInScope(organization, { projectId: project.id, repository: project.repository }),
    )
    return projectItems(
      projectsAtHand(own, opened),
      pathname,
      isError || own.length < (data ?? []).length,
    )
  }, [data, organization, opened, pathname, isError])
}
