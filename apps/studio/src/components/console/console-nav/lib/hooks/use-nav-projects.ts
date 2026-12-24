import { useQuery } from '@tanstack/react-query'
import { useLocation } from '@tanstack/react-router'
import { useMemo } from 'react'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { projectItems } from '../project-items'
import type { NavProjects } from '../types'

/** Error-tracking projects, each opening its settings; the full list is one row below them. */
export function useNavProjects(): NavProjects {
  const { data, isError } = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const pathname = useLocation({ select: (location) => location.pathname })

  return useMemo(
    () => ({ total: data?.length ?? 0, items: projectItems(data ?? [], pathname, isError) }),
    [data, pathname, isError],
  )
}
