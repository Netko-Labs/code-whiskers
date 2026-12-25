import { useQuery } from '@tanstack/react-query'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { useConsoleScope } from '../../../../shared/console-scope'
import type { RepositoryScope } from '../types'
import { repositoryReach } from '../utils'

/** Reviews belong to a repository, so a project counts for the one it is linked to. */
export function useRepositoryScope(): RepositoryScope {
  const scope = useConsoleScope()
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  return {
    scope,
    repository: scope.repository ?? undefined,
    reach: repositoryReach(scope, projects),
  }
}
