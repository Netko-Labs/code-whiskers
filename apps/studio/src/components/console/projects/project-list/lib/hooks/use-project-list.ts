import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { useConsoleScope } from '../../../../shared/console-scope'
import { refreshEvery, useRetryFailed } from '../../../../shared/failed-reads'
import { LIST_REFRESH_MS } from '../constants'
import type { ProjectListState } from '../types'
import { inScopeOf, sortProjects } from '../utils'

export function useProjectList(): ProjectListState {
  const scope = useConsoleScope()
  const retry = useRetryFailed()
  const { data, isPending, isError } = useQuery({
    ...whiskersProjectsQuery(),
    retry: false,
    refetchInterval: refreshEvery(LIST_REFRESH_MS),
  })

  return {
    projects: useMemo(
      () => sortProjects(inScopeOf(data ?? [], scope.projectIds)),
      [data, scope.projectIds],
    ),
    scope,
    hasProjects: !!data && data.length > 0,
    isLoading: isPending,
    isError: isError && !data,
    retry,
  }
}
