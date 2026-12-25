import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import {
  okSchema,
  organizationListSchema,
  type RepositoryChange,
  repositoryListSchema,
  syncResultSchema,
} from '../lib'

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

export const changeRepository = (id: number, change: RepositoryChange) =>
  fetchStudio(`/repositories/${id}`, okSchema, 'PATCH', change)
