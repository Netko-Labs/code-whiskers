import { queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  type HotspotPlace,
  params,
  WHISKERS_QUERY_KEY,
  whiskersHotspotFindingsSchema,
  whiskersHotspotListSchema,
} from '../lib'

export const whiskersHotspotsQuery = () =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'hotspots'],
    queryFn: () => fetchWhiskers('/hotspots', whiskersHotspotListSchema),
  })

export const whiskersHotspotFindingsQuery = ({ repository, directory }: HotspotPlace) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'hotspots', repository, directory],
    queryFn: () =>
      fetchWhiskers(
        `/hotspots/findings${params({ repository, directory })}`,
        whiskersHotspotFindingsSchema,
      ),
  })
