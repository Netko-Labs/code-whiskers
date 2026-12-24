import { useQuery } from '@tanstack/react-query'
import { memoryQuery, organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { useConsoleScope } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { MemoryState } from '../types'
import { needsProjects } from '../utils'

/** All of them must load: without one, "none" and "not read" would look the same. */
export function useMemory(): MemoryState {
  const scope = useConsoleScope()
  const retry = useRetryFailed()
  const notes = useQuery({ ...memoryQuery(), retry: false })
  const organizations = useQuery({ ...organizationsQuery(), retry: false })
  const repositories = useQuery({ ...repositoriesQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const reads = [notes, organizations, repositories, ...(needsProjects(scope) ? [projects] : [])]

  return {
    notes: notes.data ?? [],
    organizations: organizations.data ?? [],
    repositories: repositories.data ?? [],
    isLoading: reads.some((read) => read.isPending),
    isError: reads.some((read) => read.isError && !read.data),
    retry,
  }
}
