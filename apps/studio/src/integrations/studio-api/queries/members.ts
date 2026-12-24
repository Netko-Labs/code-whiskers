import { queryOptions } from '@tanstack/react-query'
import { isAccessRefusal } from '@/integrations/observability'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import { githubLoginSchema, memberListSchema, viewerSchema } from '../lib'

/**
 * Who is here and whether they may come in. Reading it renews the session, so a tab left open for
 * days reads it again when someone returns to it.
 */
export const viewerQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'me'],
    queryFn: () => fetchStudio('/me', viewerSchema),
    staleTime: 60 * 60 * 1000,
    retry: (failures, error) => failures < 2 && !isAccessRefusal(error),
  })

export const githubLoginQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'me', 'github'],
    queryFn: () => fetchStudio('/me/github', githubLoginSchema),
    staleTime: Number.POSITIVE_INFINITY,
  })

export const membersQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'members'],
    queryFn: () => fetchStudio('/members', memberListSchema),
  })
