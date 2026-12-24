import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  COMMIT_SYNC_POLL_MS,
  type CommitStatus,
  type CursorPages,
  type ProjectScope,
  params,
  RELEASE_PAGE_SIZE,
  RELEASE_REST_PAGE_SIZE,
  type ReleaseIssueList,
  type ReleaseKey,
  type ReleaseListParams,
  scoped,
  scopedOr,
  scopeKey,
  WHISKERS_QUERY_KEY,
  type WhiskersDeployPage,
  type WhiskersIssuePage,
  type WhiskersReleasePage,
  whiskersDeployPageSchema,
  whiskersIssuePageSchema,
  whiskersReleaseDetailSchema,
  whiskersReleaseListSchema,
  whiskersReleasePageSchema,
  whiskersSuspectCommitsSchema,
} from '../lib'

const EMPTY_RELEASE_PAGE: WhiskersReleasePage = {
  releases: [],
  nextCursor: null,
  total: 0,
  environments: [],
}

const pollWhilePending = (status: CommitStatus | null | undefined) =>
  status === 'pending' ? COMMIT_SYNC_POLL_MS : false

export const whiskersReleasesQuery = (projectIds?: ProjectScope) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'releases', scopeKey(projectIds)],
    queryFn: () =>
      scoped(projectIds, (projectId) =>
        fetchWhiskers(`/releases${params({ projectId })}`, whiskersReleaseListSchema),
      ),
  })

/** Cursor pages of releases, searched and filtered by the worker. */
export const whiskersReleasePagesQuery = ({
  projectIds,
  environment,
  q,
  isOpenOnly,
}: ReleaseListParams) =>
  infiniteQueryOptions({
    queryKey: [
      WHISKERS_QUERY_KEY,
      'releases',
      'pages',
      { scope: scopeKey(projectIds), environment, q, isOpenOnly },
    ],
    queryFn: ({ pageParam }) =>
      scopedOr(projectIds, EMPTY_RELEASE_PAGE, (projectId) =>
        fetchWhiskers(
          `/releases${params({
            projectId,
            environment,
            q,
            open: isOpenOnly ? 'true' : undefined,
            cursor: pageParam ?? undefined,
            limit: String(RELEASE_PAGE_SIZE),
          })}`,
          whiskersReleasePageSchema,
        ),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
  })

// Under the `releases` key so the `issues` realtime topic refreshes them with the list.
export const whiskersReleaseQuery = (projectId: string, version: string) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'releases', 'detail', projectId, version],
    queryFn: () =>
      fetchWhiskers(
        `/releases/detail?${new URLSearchParams({ projectId, version })}`,
        whiskersReleaseDetailSchema,
      ),
    refetchInterval: (query) => pollWhilePending(query.state.data?.commitStatus),
  })

const pageSearch = ({ projectId, version }: ReleaseKey, cursor: string | null) => ({
  projectId,
  version,
  cursor: cursor ?? undefined,
  limit: String(RELEASE_REST_PAGE_SIZE),
})

export const whiskersReleaseIssuePages = (
  release: ReleaseKey,
  list: ReleaseIssueList,
): CursorPages<WhiskersIssuePage> => ({
  queryKey: [WHISKERS_QUERY_KEY, 'releases', 'issues', release.projectId, release.version, list],
  queryFn: ({ pageParam }) =>
    fetchWhiskers(
      `/releases/issues${params({ list, ...pageSearch(release, pageParam) })}`,
      whiskersIssuePageSchema,
    ),
})

export const whiskersReleaseDeployPages = (
  release: ReleaseKey,
): CursorPages<WhiskersDeployPage> => ({
  queryKey: [WHISKERS_QUERY_KEY, 'releases', 'deploys', release.projectId, release.version],
  queryFn: ({ pageParam }) =>
    fetchWhiskers(
      `/releases/deploys${params(pageSearch(release, pageParam))}`,
      whiskersDeployPageSchema,
    ),
})

export const whiskersSuspectCommitsQuery = (issueId: string) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'releases', 'suspects', issueId],
    queryFn: () =>
      fetchWhiskers(
        `/issues/${encodeURIComponent(issueId)}/suspect-commits`,
        whiskersSuspectCommitsSchema,
      ),
    refetchInterval: (query) => pollWhilePending(query.state.data?.commitStatus),
  })
