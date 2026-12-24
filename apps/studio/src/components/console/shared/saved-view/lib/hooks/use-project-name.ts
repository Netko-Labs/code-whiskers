import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'
import { whiskersProjectsQuery } from '@/integrations/whiskers'

export function useProjectName(): (id: string) => string {
  const { data } = useQuery({ ...whiskersProjectsQuery(), retry: false })
  return useCallback(
    (id) => data?.find((project) => project.id === id)?.name ?? `project ${id}`,
    [data],
  )
}
