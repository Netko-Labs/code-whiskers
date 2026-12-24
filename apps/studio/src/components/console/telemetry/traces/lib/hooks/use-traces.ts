import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { whiskersTraceStatsQuery, whiskersTracesQuery } from '@/integrations/whiskers'
import { useConsoleScope } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { windowSpecOf } from '../../../shared/telemetry-time'
import type { TraceSearch, TracesState, TraceUpdate } from '../types'
import { isTraceSearchFiltered, nextTraceSearch, toTraceFilter, uniqueTraces } from '../utils'
import { NO_TRACE_FILTERS, TRACE_BUCKETS, TRACE_RANGE_FALLBACK } from '../values'

/** The URL owns the search; the list comes in pages, what it adds up to in one answer. */
export function useTraces(search: TraceSearch): TracesState {
  const navigate = useNavigate({ from: '/console/traces/' })
  const { projectIds } = useConsoleScope()
  const retry = useRetryFailed()
  const window = windowSpecOf(search, TRACE_RANGE_FALLBACK)
  const filter = toTraceFilter(search, projectIds)
  const list = useInfiniteQuery({
    ...whiskersTracesQuery(filter, window, search.sort),
    retry: false,
  })
  const stats = useQuery({
    ...whiskersTraceStatsQuery(filter, window, TRACE_BUCKETS),
    retry: false,
  })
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
      data: stats.data,
      isError: stats.isError,
      isStale: stats.isPlaceholderData,
    },
  }
}
