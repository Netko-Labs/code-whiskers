import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  columnParams,
  LOG_PAGE_SIZE,
  type LogFilterParams,
  logFilterParams,
  type ProjectScope,
  params,
  REFRESH_MAX_MS,
  refreshEveryMs,
  scoped,
  scopedOr,
  scopeKey,
  WHISKERS_QUERY_KEY,
  type WhiskersLogVolume,
  WINDOW_GRAINS,
  type WindowSpec,
  whiskersLogListSchema,
  whiskersLogPatternListSchema,
  whiskersLogVolumeSchema,
  windowParams,
} from '../lib'

function filterKey({ projectIds, ...filter }: LogFilterParams) {
  return [scopeKey(projectIds), filter]
}

function readLogs(filter: LogFilterParams, window: WindowSpec, before?: number) {
  return scoped(filter.projectIds, (projectId) =>
    fetchWhiskers(
      `/logs${params({
        ...logFilterParams(filter),
        ...windowParams(window),
        projectId,
        before: before ? String(before) : undefined,
      })}`,
      whiskersLogListSchema,
    ),
  )
}

/** The newest lines of a window, one page of them: what a live view reads again and again. */
export const whiskersLogsQuery = (filter: LogFilterParams, window: WindowSpec) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'logs', 'newest', ...filterKey(filter), window],
    queryFn: () => readLogs(filter, window),
    meta: 'sinceMs' in window ? undefined : { refreshEveryMs: REFRESH_MAX_MS },
    placeholderData: keepPreviousData,
  })

/**
 * Back in time from a line already read. Its key is not one a realtime topic names: what is older
 * does not change under the reader, and following it would read every loaded page again.
 */
export const whiskersOlderLogsQuery = (
  filter: LogFilterParams,
  window: WindowSpec,
  before: number | undefined,
) =>
  infiniteQueryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'older-logs', ...filterKey(filter), window, before ?? null],
    initialPageParam: before,
    queryFn: ({ pageParam }) => readLogs(filter, window, pageParam),
    getNextPageParam: (page) => (page.length >= LOG_PAGE_SIZE ? page.at(-1)?.id : undefined),
    enabled: before !== undefined,
  })

const EMPTY_VOLUME: WhiskersLogVolume = {
  from: new Date(0),
  to: new Date(0),
  stepMs: 0,
  buckets: [],
}

export const whiskersLogVolumeQuery = (
  filter: LogFilterParams,
  window: WindowSpec,
  buckets: number,
) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'logs', 'volume', ...filterKey(filter), window, buckets],
    queryFn: () =>
      scopedOr(filter.projectIds, EMPTY_VOLUME, (projectId) =>
        fetchWhiskers(
          `/logs/volume${params({
            ...logFilterParams(filter),
            ...columnParams(window, buckets),
            projectId,
          })}`,
          whiskersLogVolumeSchema,
        ),
      ),
    meta: { refreshEveryMs: refreshEveryMs(window, buckets) },
    placeholderData: keepPreviousData,
  })

/** The triage inbox's default: error and fatal shapes over the last day. */
export const whiskersLogPatternsQuery = (projectIds?: ProjectScope) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'log-patterns', scopeKey(projectIds)],
    queryFn: () =>
      scoped(projectIds, (projectId) =>
        fetchWhiskers(`/log-patterns${params({ projectId })}`, whiskersLogPatternListSchema),
      ),
  })

/** Every line of a window by shape, the most common ones first. */
export const whiskersExplorerPatternsQuery = (filter: LogFilterParams, window: WindowSpec) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'log-patterns', 'explorer', ...filterKey(filter), window],
    queryFn: () =>
      scoped(filter.projectIds, (projectId) =>
        fetchWhiskers(
          `/log-patterns${params({
            ...logFilterParams(filter),
            ...windowParams(window),
            projectId,
            sort: 'frequent',
          })}`,
          whiskersLogPatternListSchema,
        ),
      ),
    meta: { refreshEveryMs: refreshEveryMs(window, WINDOW_GRAINS) },
    placeholderData: keepPreviousData,
  })
