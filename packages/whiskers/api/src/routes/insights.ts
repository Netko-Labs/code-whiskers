import {
  HotspotPlaceSchema,
  OverviewQuerySchema,
  UsageQuerySchema,
} from '@code-whiskers/whiskers-domain'
import {
  getHotspotFindings,
  getHotspots,
  getInstanceStats,
  getOverview,
  getUsage,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { projectIdsOf } from '../shared'

/** Read-only management surface for dashboards and smoke tests. */
export const insightRoutes = new Elysia({ name: 'insights', prefix: '/v1' })
  // (◕‿◕) the 10,000-foot view, bucketed over a range
  .get('/overview', { query: OverviewQuerySchema }, ({ query }) =>
    getOverview({
      range: query.range,
      offset: query.offset,
      projectIds: projectIdsOf(query.projectId),
      repository: query.repository?.trim() || undefined,
      owner: query.owner?.trim() || undefined,
    }),
  )
  // (￣ー￣) what the worker holds and whether it keeps up
  .get('/instance', () => getInstanceStats())
  // (￣ー￣) how much arrived per day, kept past retention
  .get('/usage', { query: UsageQuerySchema }, ({ query }) => getUsage(query.days))
  // (・_・ヾ where findings keep landing
  .get('/hotspots', () => getHotspots())
  // (・_・ヾ which ones, in one of those places
  .get('/hotspots/findings', { query: HotspotPlaceSchema }, ({ query }) =>
    getHotspotFindings(query),
  )
