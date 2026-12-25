import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { whiskersPullRequestsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { usePausedRepositories } from '../../../shared/paused-repositories'
import { useRepositoryScope } from '../../../shared/repository-scope'
import type { PullRequestListState, PullRequestSearch } from '../types'
import { arrivalEntry, groupsOf, isFiltered, pullRequestListView, rowsOf } from '../utils'
import { useArrivals } from './use-arrivals'
import { useGithubLogin } from './use-github-login'

/** Pages of one tab, in the worker's order and with its counts. */
export function usePullRequestList(search: PullRequestSearch): PullRequestListState {
  const { scope, repository, reach } = useRepositoryScope()
  const viewer = useGithubLogin()
  const { login } = viewer
  const owner = scope.organization ?? undefined
  const isNobody = !!search.mine && login === null
  const state = search.state ?? 'open'
  const author = search.mine ? (login ?? undefined) : undefined
  // Without a repository or a login to name, the question would be the one for everything.
  const isAskable = reach === 'ready' && !isNobody
  const pages = useInfiniteQuery({
    ...whiskersPullRequestsQuery({ state, repository, owner, q: search.q, author }),
    enabled: isAskable,
    retry: false,
  })

  const loaded = isAskable ? pages.data?.pages : undefined
  const first = loaded?.[0]
  const rows = useMemo(() => rowsOf(loaded), [loaded])
  const answer = useMemo(
    () =>
      loaded && !pages.isPlaceholderData
        ? {
            question: JSON.stringify([state, repository, owner, search.q, author, loaded.length]),
            entries: rows.map(arrivalEntry),
          }
        : null,
    [loaded, pages.isPlaceholderData, rows, state, repository, owner, search.q, author],
  )

  return {
    view: pullRequestListView({
      rowCount: rows.length,
      counts: first?.counts,
      isPending:
        reach === 'resolving' ||
        (isNobody ? viewer.isPending : pages.isPending || pages.isPlaceholderData),
      isFailed: reach === 'failed' || pages.isError || (isNobody && viewer.isError),
      hasRepository: reach !== 'none',
      isScoped: scope.value !== null,
      isFiltered: isFiltered(search),
    }),
    state,
    rows,
    groups: useMemo(() => groupsOf(rows, first?.bands), [rows, first?.bands]),
    counts: first?.counts,
    total: Math.max(first?.total ?? 0, rows.length),
    scope,
    arrivals: useArrivals(answer),
    viewerLogin: login,
    pausedSlugs: usePausedRepositories(),
    isStale: pages.isPlaceholderData,
    isRefreshFailed: pages.isRefetchError,
    hasMore: pages.hasNextPage,
    isLoadingMore: pages.isFetchingNextPage,
    isLoadMoreFailed: pages.isFetchNextPageError,
    loadMore: () => void pages.fetchNextPage(),
    retry: useRetryFailed(),
  }
}
