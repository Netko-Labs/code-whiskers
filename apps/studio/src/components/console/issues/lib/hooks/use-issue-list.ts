import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { whiskersIssuesQuery, whiskersProjectsQuery } from '@/integrations/whiskers'
import { scopeReachOf, useConsoleScope } from '../../../shared/console-scope'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { IssueListState, SavedIssueView } from '../types'
import {
  isIssueSearchFiltered,
  issueListParams,
  listViewOf,
  silentProjectsOf,
  statusOf,
  visibleIssues,
} from '../utils'
import { useAssignedIds } from './use-assigned-ids'

/**
 * Cursor pages of one view, and why there are none. Until the projects are known an empty answer
 * means nothing yet: they are the scope, and may not have sent anything. Nor until "me" is known.
 */
export function useIssueList({ kind, search }: SavedIssueView): IssueListState {
  const scope = useConsoleScope()
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const assigned = useAssignedIds(!!search.mine, statusOf(kind, search))
  const params = useMemo(
    () => issueListParams(kind, search, scope.projectIds, assigned.ids),
    [kind, search, scope.projectIds, assigned.ids],
  )
  const pages = useInfiniteQuery({ ...whiskersIssuesQuery(params), retry: false })

  const loaded = useMemo(() => pages.data?.pages.flatMap((page) => page.issues) ?? [], [pages.data])
  const rows = useMemo(() => visibleIssues(loaded, params), [loaded, params])
  const isOneProject = (scope.projectIds ?? projects.data)?.length === 1
  const reach = scopeReachOf(scope, projects)
  const silentProjects = silentProjectsOf(projects.data, scope.projectIds)
  const view = listViewOf({
    rowCount: rows.length,
    isPending:
      pages.isPending || pages.isPlaceholderData || assigned.isPending || projects.isPending,
    isFailed: pages.isError || assigned.isFailed || reach === 'failed',
    isFiltered: isIssueSearchFiltered(search),
    hasNoProjects: projects.data?.length === 0,
    isOutOfReach: reach === 'none',
    isSilent: silentProjects.length > 0,
  })

  return {
    view,
    isUnused: view === 'no-projects' || view === 'out-of-reach' || view === 'silent',
    rows,
    total: Math.max(rows.length, (pages.data?.pages[0]?.total ?? 0) - loaded.length + rows.length),
    params,
    scope,
    projectNames: useMemo(
      () => new Map(isOneProject ? [] : projects.data?.map(({ id, name }) => [id, name])),
      [projects.data, isOneProject],
    ),
    silentProjects,
    isStale: pages.isPlaceholderData,
    isRefreshFailed: pages.isRefetchError,
    hasMore: pages.hasNextPage,
    isLoadingMore: pages.isFetchingNextPage,
    isLoadMoreFailed: pages.isFetchNextPageError,
    loadMore: () => void pages.fetchNextPage(),
    loadAll: async () => {
      let result = await pages.fetchNextPage()
      while (result.hasNextPage && !result.isError) result = await result.fetchNextPage()
      const all = result.data?.pages.flatMap((page) => page.issues) ?? []
      return { ids: visibleIssues(all, params).map(({ id }) => id), isComplete: !result.isError }
    },
    retry: useRetryFailed(),
  }
}
