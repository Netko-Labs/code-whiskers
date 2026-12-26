import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { whiskersTraceStatsQuery, whiskersTracesQuery } from '@/integrations/whiskers'
import { useScopeReach } from '../../../../shared/console-scope'
import { windowSpecOf } from '../../../shared/telemetry-time'
import { isUncounted } from '../../../shared/time-chart'
import type { TraceSearch, TracesState, TraceUpdate } from '../types'
import { isTraceSearchFiltered, nextTraceSearch, toTraceFilter, uniqueTraces } from '../utils'
import { NO_TRACE_FILTERS, TRACE_BUCKETS, TRACE_RANGE_FALLBACK } from '../values'

/** The URL owns the search; the list comes in pages, what it adds up to in one answer. */
export function useTraces(search: TraceSearch): TracesState {
  const navigate = useNavigate({ from: '/console/traces/' })
  const { scope, reach, retry } = useScopeReach()
  const window = windowSpecOf(search, TRACE_RANGE_FALLBACK)
  const filter = toTraceFilter(search, scope.projectIds)
  const list = useInfiniteQuery({
    ...whiskersTracesQuery(filter, window, search.sort),
    retry: false,
  })
  const stats = useQuery({
    ...whiskersTraceStatsQuery(filter, window, TRACE_BUCKETS),
    retry: false,
  })
  const { data, isPlaceholderData } = stats
  const isUnread = isUncounted({ isNone: data?.count === 0, isPlaceholderData, reach })
  const update: TraceUpdate = (patch, options) =>
    void navigate({
      search: (previous) => nextTraceSearch(previous, patch),
      replace: options?.replace,
    })

  return {
    search,
    window,
    isFiltered: isTraceSearchFiltered(search),
    update,
    clearFilters: () => update(NO_TRACE_FILTERS),
    retry,
    list: {
      traces: uniqueTraces(list.data?.pages.map((page) => page.traces) ?? []),
      isPending: list.isPending,
      isError: list.isError && !list.data,
      isStale: list.isPlaceholderData,
      hasMore: list.hasNextPage,
      isLoadingMore: list.isFetchingNextPage,
      isMoreError: list.isFetchNextPageError,
      loadMore: () => void list.fetchNextPage(),
    },
    stats: {
      data: isUnread ? undefined : data,
      isError: stats.isError,
      isStale: isPlaceholderData && !isUnread,
    },
  }
}
