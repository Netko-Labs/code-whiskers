import { queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  type ProjectScope,
  params,
  REFRESH_MAX_MS,
  scopedOr,
  scopeKey,
  WHISKERS_QUERY_KEY,
  type WhiskersLatestTelemetry,
  whiskersLatestTelemetrySchema,
} from '../lib'

const NOTHING_SENT: WhiskersLatestTelemetry = { lastLogAt: null, lastSpanAt: null }

/** When the scope was last heard from, whatever window the page shows. */
export const whiskersLatestTelemetryQuery = (projectIds: ProjectScope) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'latest-telemetry', scopeKey(projectIds)],
    queryFn: () =>
      scopedOr(projectIds, NOTHING_SENT, (projectId) =>
        fetchWhiskers(`/telemetry/latest${params({ projectId })}`, whiskersLatestTelemetrySchema),
      ),
    meta: { refreshEveryMs: REFRESH_MAX_MS },
  })
