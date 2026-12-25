import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import { whiskersReviewedRepositoriesQuery } from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import { isInScope, useOrganizationScope } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { RepositoryFilter, RepositoryListState } from '../types'
import {
  groupByOwner,
  repositoryEntries,
  repositoryListView,
  shownRepositories,
  tabCounts,
} from '../utils'

/** Every repository GitHub lists for the viewer in the organization picked, with its last review. */
export function useRepositoryList({ tab, query }: RepositoryFilter): RepositoryListState {
  const scope = useOrganizationScope()
  const repositories = useQuery({ ...repositoriesQuery(), retry: false })
  const reviewed = useQuery({ ...whiskersReviewedRepositoriesQuery(), retry: false })
  const organizations = useQuery({ ...organizationsQuery(), retry: false })
  const data = useMemo(
    () =>
      repositories.data?.filter((repository) =>
        isInScope(scope, { repository: slugOf(repository) }),
      ),
    [repositories.data, scope],
  )
  const entries = useMemo(() => repositoryEntries(data ?? [], reviewed.data), [data, reviewed.data])
  const shown = shownRepositories(entries, { tab, query })

  return {
    view: repositoryListView({
      shown: shown.length,
      total: data?.length,
      isFailed: repositories.isError,
      isSearched: query.trim() !== '',
      isScopeEmpty: !!repositories.data?.length && data?.length === 0,
      hasOrganization:
        organizations.isError || (organizations.data && organizations.data.length > 0),
    }),
    scope,
    groups: groupByOwner(shown),
    entries,
    counts: data && tabCounts(data),
    isRefreshFailed: repositories.isRefetchError,
    reviews: reviewed.data ? 'ready' : reviewed.isError ? 'failed' : 'pending',
    retry: useRetryFailed(),
  }
}
