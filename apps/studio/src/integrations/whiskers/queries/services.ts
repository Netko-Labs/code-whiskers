import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  columnParams,
  type ProjectScope,
  params,
  REFRESH_MAX_MS,
  refreshEveryMs,
  scoped,
  scopedOr,
  scopeKey,
  WHISKERS_QUERY_KEY,
  type WhiskersServiceStatsPage,
  type WindowSpec,
  whiskersServiceListSchema,
  whiskersServiceStatsPageSchema,
  windowParams,
} from '../lib'

/** Who reported in the window: the choices of the service and environment menus. */
export const whiskersServicesQuery = (projectIds: ProjectScope, window: WindowSpec) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'services', scopeKey(projectIds), window],
    queryFn: () =>
      scoped(projectIds, (projectId) =>
        fetchWhiskers(
          `/services${params({ ...windowParams(window), projectId })}`,
          whiskersServiceListSchema,
        ),
      ),
    meta: { refreshEveryMs: REFRESH_MAX_MS },
    placeholderData: keepPreviousData,
  })

const EMPTY_STATS: WhiskersServiceStatsPage = {
  from: new Date(0),
  to: new Date(0),
  stepMs: 0,
  services: [],
}

export const whiskersServiceStatsQuery = (
  projectIds: ProjectScope,
  window: WindowSpec,
  buckets: number,
  environment?: string,
) =>
  queryOptions({
    queryKey: [
      WHISKERS_QUERY_KEY,
      'services',
      'stats',
      scopeKey(projectIds),
      window,
      buckets,
      environment ?? null,
    ],
    queryFn: () =>
      scopedOr(projectIds, EMPTY_STATS, (projectId) =>
        fetchWhiskers(
          `/services/stats${params({
            ...columnParams(window, buckets),
            projectId,
            environment,
          })}`,
          whiskersServiceStatsPageSchema,
        ),
      ),
    meta: { refreshEveryMs: refreshEveryMs(window, buckets) },
    placeholderData: keepPreviousData,
  })
