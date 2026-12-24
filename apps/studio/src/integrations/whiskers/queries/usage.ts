import { queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import { usageSchema, WHISKERS_QUERY_KEY } from '../lib'

/** One entry per UTC day, oldest first; the last one is today so far. */
export const usageQuery = (days: number) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'usage', days],
    queryFn: () => fetchWhiskers(`/usage?days=${days}`, usageSchema),
  })
