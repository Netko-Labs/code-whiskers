import { queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import { WHISKERS_QUERY_KEY, whiskersInstanceSchema } from '../lib'

export const whiskersInstanceQuery = () =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'instance'],
    queryFn: () => fetchWhiskers('/instance', whiskersInstanceSchema),
  })
