import { useQuery } from '@tanstack/react-query'
import { whiskersHotspotsQuery } from '@/integrations/whiskers'
import { isInScope } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { useRepositoryScope } from '../../../shared/repository-scope'
import type { CodebaseMapState, MapFilter } from '../types'
import { codebaseMapView, matchesFilter } from '../utils'

/** The directories findings landed in, the most blocking ones first, as the worker ranks them. */
export function useCodebaseMap(filter: MapFilter): CodebaseMapState {
  const { scope, reach } = useRepositoryScope()
  const { data, isError, isRefetchError } = useQuery({ ...whiskersHotspotsQuery(), retry: false })
  const spots = data?.filter(({ repository }) => isInScope(scope, { repository }))
  const rows = spots?.filter((spot) => matchesFilter(spot, filter)) ?? []

  return {
    view: codebaseMapView({
      shown: rows.length,
      total: reach === 'resolving' ? undefined : spots?.length,
      isFailed: isError,
      reach,
      isScoped: scope.value !== null,
    }),
    rows,
    scale: Math.max(1, ...(spots ?? []).map(({ findings }) => findings)),
    total: spots?.length,
    areOwnersKnown: (spots ?? []).every(({ isOwnerKnown }) => isOwnerKnown),
    scope,
    isRefreshFailed: isRefetchError,
    retry: useRetryFailed(),
  }
}
