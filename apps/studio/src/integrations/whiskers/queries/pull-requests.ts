import { infiniteQueryOptions, keepPreviousData } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  KNOWN_REVIEW_STATUSES,
  PULL_REQUEST_PAGE_SIZE,
  type PullRequestListParams,
  params,
  WHISKERS_QUERY_KEY,
  whiskersPullRequestListSchema,
} from '../lib'

/**
 * Pages of pull requests, under `reviews` so that a finished review refreshes the open list. A
 * filter change keeps the old rows on screen until the new ones land.
 */
export const whiskersPullRequestsQuery = ({
  state,
  repository,
  q,
  author,
}: PullRequestListParams) =>
  infiniteQueryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews', 'pull-requests', { state, repository, q, author }],
    queryFn: ({ pageParam }) => {
      const search = params({
        state,
        repository,
        q,
        author,
        status: KNOWN_REVIEW_STATUSES,
        cursor: pageParam ?? undefined,
        limit: String(PULL_REQUEST_PAGE_SIZE),
      })
      return fetchWhiskers(`/pull-requests${search}`, whiskersPullRequestListSchema)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    placeholderData: keepPreviousData,
  })
