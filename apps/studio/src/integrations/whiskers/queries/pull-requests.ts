import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  KNOWN_REVIEW_STATUSES,
  OPEN_PULL_REQUEST_BATCHES,
  type OpenPullRequests,
  PULL_REQUEST_BATCH,
  PULL_REQUEST_PAGE_SIZE,
  type PullRequestListParams,
  params,
  WHISKERS_QUERY_KEY,
  whiskersPullRequestListSchema,
} from '../lib'

function fetchPullRequests(query: PullRequestListParams, cursor: string | null, limit: number) {
  const { state, repository, owner, q, author } = query
  const search = params({
    state,
    repository,
    owner,
    q,
    author,
    status: KNOWN_REVIEW_STATUSES,
    cursor: cursor ?? undefined,
    limit: String(limit),
  })
  return fetchWhiskers(`/pull-requests${search}`, whiskersPullRequestListSchema)
}

/**
 * Pages of pull requests, under `reviews` so that a finished review refreshes the open list. A
 * filter change keeps the old rows on screen until the new ones land.
 */
export const whiskersPullRequestsQuery = ({
  state,
  repository,
  owner,
  q,
  author,
}: PullRequestListParams) =>
  infiniteQueryOptions({
    queryKey: [
      WHISKERS_QUERY_KEY,
      'reviews',
      'pull-requests',
      { state, repository, owner, q, author },
    ],
    queryFn: ({ pageParam }) =>
      fetchPullRequests({ state, repository, owner, q, author }, pageParam, PULL_REQUEST_PAGE_SIZE),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
  })

async function readOpenPullRequests(): Promise<OpenPullRequests> {
  const pulls: OpenPullRequests['pulls'] = []
  let cursor: string | null = null
  for (let batch = 0; batch < OPEN_PULL_REQUEST_BATCHES; batch += 1) {
    const page = await fetchPullRequests({ state: 'open' }, cursor, PULL_REQUEST_BATCH)
    pulls.push(...page.pullRequests)
    cursor = page.nextCursor
    if (!cursor) break
  }
  return { pulls, isCut: cursor !== null }
}

/** Every open pull request of the instance: what the inbox, its badges and the scope picker read. */
export const whiskersOpenPullRequestsQuery = () =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews', 'open-pull-requests'],
    queryFn: readOpenPullRequests,
  })
