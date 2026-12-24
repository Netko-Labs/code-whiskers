import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { whiskersServiceStatsQuery } from '@/integrations/whiskers'
import { useConsoleScope } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { windowSpecOf } from '../../../shared/telemetry-time'
import type { ServicesSearch, ServicesState } from '../types'
import { cleanServicesSearch } from '../utils'
import { SERVICE_BUCKETS, SERVICES_RANGE_FALLBACK } from '../values'

export function useServices(search: ServicesSearch): ServicesState {
  const navigate = useNavigate({ from: '/console/services' })
  const { projectIds } = useConsoleScope()
  const retry = useRetryFailed()
  const window = windowSpecOf(search, SERVICES_RANGE_FALLBACK)
  const query = useQuery({
    ...whiskersServiceStatsQuery(projectIds, window, SERVICE_BUCKETS, search.environment),
    retry: false,
  })

  return {
    search,
    window,
    page: query.data,
    isPending: query.isPending,
    isError: query.isError && !query.data,
    isStale: query.isPlaceholderData,
    update: (patch) =>
      void navigate({ search: (previous) => cleanServicesSearch({ ...previous, ...patch }) }),
    retry,
  }
}
