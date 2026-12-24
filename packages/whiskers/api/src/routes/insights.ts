import { OverviewQuerySchema } from '@code-whiskers/whiskers-domain'
import { getHotspots, getInstanceStats, getOverview } from '@code-whiskers/whiskers-service'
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
    }),
  )
  // (￣ー￣) what the worker holds and whether it keeps up
  .get('/instance', () => getInstanceStats())
  // (・_・ヾ where findings keep landing
  .get('/hotspots', () => getHotspots())
