import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import { whiskersReviewedRepositoriesQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { RepositoryFilter, RepositoryListState } from '../types'
import {
  groupByOwner,
  repositoryEntries,
  repositoryListView,
  shownRepositories,
  tabCounts,
} from '../utils'

/** Every repository GitHub lists for the viewer, with when each was last reviewed. */
export function useRepositoryList({ tab, query }: RepositoryFilter): RepositoryListState {
  const { data, isError, isRefetchError } = useQuery({ ...repositoriesQuery(), retry: false })
  const reviewed = useQuery({ ...whiskersReviewedRepositoriesQuery(), retry: false })
  const organizations = useQuery({ ...organizationsQuery(), retry: false })
  const entries = useMemo(() => repositoryEntries(data ?? [], reviewed.data), [data, reviewed.data])
  const shown = shownRepositories(entries, { tab, query })

  return {
    view: repositoryListView({
      shown: shown.length,
      total: data?.length,
      isFailed: isError,
      isSearched: query.trim() !== '',
      hasOrganization:
        organizations.isError || (organizations.data && organizations.data.length > 0),
    }),
    groups: groupByOwner(shown),
    entries,
    counts: data && tabCounts(data),
    isRefreshFailed: isRefetchError,
    reviews: reviewed.data ? 'ready' : reviewed.isError ? 'failed' : 'pending',
    retry: useRetryFailed(),
  }
}
