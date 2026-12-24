import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import { okSchema, organizationListSchema, repositoryListSchema, syncResultSchema } from '../lib'

export const organizationsQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'orgs'],
    queryFn: () => fetchStudio('/orgs', organizationListSchema),
  })

export const repositoriesQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'repositories'],
    queryFn: () => fetchStudio('/repositories', repositoryListSchema),
  })

/** `isFresh` when a person asks: the automatic sync may take the worker's recent answer. */
export const syncGithub = ({ isFresh = false } = {}) =>
  fetchStudio(isFresh ? '/orgs/sync?fresh=1' : '/orgs/sync', syncResultSchema, 'POST')

export const setRepositoryWatched = (id: number, isWatched: boolean) =>
  fetchStudio(`/repositories/${id}`, okSchema, 'PATCH', { isWatched })

export const setAgentMergeAllowed = (id: number, isAgentMergeAllowed: boolean) =>
  fetchStudio(`/repositories/${id}`, okSchema, 'PATCH', { isAgentMergeAllowed })

export const setDocsOnlySkipped = (id: number, isDocsOnlySkipped: boolean) =>
  fetchStudio(`/repositories/${id}`, okSchema, 'PATCH', { isDocsOnlySkipped })
