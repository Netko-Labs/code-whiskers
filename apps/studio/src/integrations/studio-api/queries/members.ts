import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import { githubLoginSchema, memberListSchema, viewerSchema } from '../lib'

export const viewerQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'me'],
    queryFn: () => fetchStudio('/me', viewerSchema),
    staleTime: Number.POSITIVE_INFINITY,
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
