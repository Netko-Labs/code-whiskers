import { useQuery } from '@tanstack/react-query'
import {
  type OverviewRange,
  whiskersOverviewQuery,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import { CLOCK_REFRESH_MS } from '../../../shared/console-data'
import { useConsoleScope } from '../../../shared/console-scope'
import { refreshEvery, useRetryFailed } from '../../../shared/failed-reads'
import type { OverviewData } from '../types'
import { canCountScope } from '../utils'

/** The ranged numbers for whatever the scope picker says; realtime refetches them. */
export function useOverviewData(range: OverviewRange): OverviewData {
  const scope = useConsoleScope()
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const canCount = canCountScope(scope, projects)
  const isScopeMissing = !canCount && projects.isError
  const query = useQuery({
    ...whiskersOverviewQuery({
      range,
      offset: new Date().getTimezoneOffset(),
      projectIds: scope.projectIds,
      repository: scope.repository,
      owner: scope.organization,
    }),
    refetchInterval: refreshEvery(CLOCK_REFRESH_MS),
    retry: false,
    enabled: canCount,
  })
  return {
    overview: query.data,
    isLoading: query.isPending && !isScopeMissing,
    isMissing: isScopeMissing || (query.isError && !query.data),
    isBehind: query.isPlaceholderData,
    retry: useRetryFailed(),
  }
}
