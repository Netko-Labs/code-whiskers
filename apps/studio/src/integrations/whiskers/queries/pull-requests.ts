import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query'
import { inBatches } from '@/shared/batches'
import { fetchWhiskers } from '../client'
import {
  KNOWN_REVIEW_STATUSES,
  OPEN_PULL_REQUEST_BATCHES,
  type OpenPullRequests,
  PULL_REQUEST_BATCH,
  PULL_REQUEST_PAGE_SIZE,
  PULL_REQUEST_REF_BATCH,
  type PullRequestListParams,
  params,
  pullRequestRef,
  WHISKERS_QUERY_KEY,
  whiskersPullRequestListSchema,
} from '../lib'

function fetchPullRequests(query: PullRequestListParams, cursor: string | null, limit: number) {
  const { state, repository, owner, q, author, refs } = query
  const search = params({
    state,
    repository,
    owner,
    q,
    author,
    refs: refs?.join(','),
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

/** A worker from before it was asked by name sends its newest ones: those of them that were meant. */
async function readPullRequestsByRef(refs: string[]): Promise<OpenPullRequests> {
  const pages = await Promise.all(
    inBatches(refs, PULL_REQUEST_REF_BATCH).map((batch) =>
      fetchPullRequests({ state: 'open', refs: batch }, null, PULL_REQUEST_BATCH),
    ),
  )
  const found = pages.flatMap(({ pullRequests }) => pullRequests)
  const pulls = found.filter((pull) => refs.includes(pullRequestRef(pull)))
  return { pulls, isCut: pulls.length < found.length }
}

/** The open ones of these, however far down the list of all of them they are. */
export const whiskersPullRequestsByRefQuery = (refs: string[]) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews', 'pull-requests-by-ref', refs.join(',')],
    queryFn: () => readPullRequestsByRef(refs),
    placeholderData: keepPreviousData,
  })
