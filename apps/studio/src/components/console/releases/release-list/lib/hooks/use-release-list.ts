import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { whiskersProjectsQuery, whiskersReleasePagesQuery } from '@/integrations/whiskers'
import { isInScope, useConsoleScope } from '../../../../shared/console-scope'
import type { ReleaseListSearch, ReleaseListState } from '../types'
import { isListFailed, projectIdsOf } from '../utils'

/** Releases in the console scope, filtered and searched by the worker. */
export function useReleaseList(search: ReleaseListSearch): ReleaseListState {
  const scope = useConsoleScope()
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const pages = useInfiniteQuery({
    ...whiskersReleasePagesQuery({
      projectIds: projectIdsOf(scope, search.project),
      environment: search.environment,
      q: search.q,
      isOpenOnly: search.show === 'open',
    }),
    retry: false,
  })
  const names = new Map(projects.data?.map((project) => [project.id, project.name]))
  const releases = pages.data?.pages.flatMap((page) => page.releases) ?? []
  const [first] = pages.data?.pages ?? []

  return {
    releases,
    total: first?.total ?? 0,
    environments: first?.environments ?? [],
    scope,
    projects: (projects.data ?? []).filter((project) =>
      isInScope(scope, { projectId: project.id, repository: project.repository }),
    ),
    projectName: (projectId) => names.get(projectId) ?? `Project ${projectId}`,
    isLoading: pages.isPending || projects.isPending,
    isError: isListFailed(pages, projects, releases.length),
    isStale: pages.isPlaceholderData,
    retry: () => {
      if (projects.isError) void projects.refetch()
      if (pages.isError) void pages.refetch()
    },
    hasMore: pages.hasNextPage,
    isLoadingMore: pages.isFetchingNextPage,
    isMoreError: pages.isFetchNextPageError,
    showMore: () => void pages.fetchNextPage(),
  }
}
