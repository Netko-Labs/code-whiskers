import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  columnParams,
  params,
  REFRESH_CHART_MAX_MS,
  REFRESH_MAX_MS,
  refreshEveryMs,
  scoped,
  scopedOr,
  scopeKey,
  TRACE_PAGE_SIZE,
  type TraceFilterParams,
  type TracePageParam,
  type TraceSort,
  traceFilterParams,
  WHISKERS_QUERY_KEY,
  type WhiskersTraceStats,
  type WindowSpec,
  whiskersSpanListSchema,
  whiskersTraceContextSchema,
  whiskersTraceListSchema,
  whiskersTraceStatsSchema,
  windowParams,
} from '../lib'

export const whiskersTracesQuery = (
  { projectIds, ...filter }: TraceFilterParams,
  window: WindowSpec,
  sort: TraceSort = 'recent',
) =>
  infiniteQueryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'traces', scopeKey(projectIds), filter, window, sort],
    initialPageParam: null as TracePageParam | null,
    queryFn: async ({ pageParam }) => {
      const bounds = pageParam?.bounds ?? windowParams(window)
      const traces = await scoped(projectIds, (projectId) =>
        fetchWhiskers(
          `/traces${params({
            ...traceFilterParams({ projectIds, ...filter }),
            ...bounds,
            projectId,
            sort,
            limit: String(TRACE_PAGE_SIZE),
            before: pageParam?.before,
          })}`,
          whiskersTraceListSchema,
        ),
      )
      const last = traces.length >= TRACE_PAGE_SIZE ? traces.at(-1) : undefined
      const next: TracePageParam | null = last ? { before: last.traceId, bounds } : null
      return { traces, next }
    },
    getNextPageParam: (page) => page.next,
    meta: { refreshEveryMs: 'sinceMs' in window ? REFRESH_CHART_MAX_MS : REFRESH_MAX_MS },
    placeholderData: keepPreviousData,
  })

const EMPTY_STATS: WhiskersTraceStats = {
  from: new Date(0),
  to: new Date(0),
  stepMs: 0,
  count: 0,
  errors: 0,
  p50Ms: null,
  p95Ms: null,
  slowestMs: null,
  points: [],
}

/** Counted over every trace the filter matches, not over the page of them on screen. */
export const whiskersTraceStatsQuery = (
  { projectIds, ...filter }: TraceFilterParams,
  window: WindowSpec,
  buckets: number,
) =>
  queryOptions({
    queryKey: [
      WHISKERS_QUERY_KEY,
      'traces',
      'stats',
      scopeKey(projectIds),
      filter,
      window,
      buckets,
    ],
    queryFn: () =>
      scopedOr(projectIds, EMPTY_STATS, (projectId) =>
        fetchWhiskers(
          `/traces/stats${params({
            ...traceFilterParams({ projectIds, ...filter }),
            ...columnParams(window, buckets),
            projectId,
          })}`,
          whiskersTraceStatsSchema,
        ),
      ),
    meta: { refreshEveryMs: refreshEveryMs(window, buckets) },
    placeholderData: keepPreviousData,
  })

const tracePath = (traceId: string) => `/traces/${encodeURIComponent(traceId)}`

export const whiskersTraceQuery = (traceId: string) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'trace', traceId],
    queryFn: () => fetchWhiskers(tracePath(traceId), whiskersSpanListSchema),
  })

export const whiskersTraceContextQuery = (traceId: string) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'trace', traceId, 'context'],
    queryFn: () => fetchWhiskers(`${tracePath(traceId)}/context`, whiskersTraceContextSchema),
  })
