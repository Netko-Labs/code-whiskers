import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { fetchWhiskers, postWhiskers, RefusalError } from '../client'
import {
  KNOWN_REVIEW_STATUSES,
  type PullRequestRef,
  params,
  REFRESH_MAX_MS,
  type RerunAnswer,
  WHISKERS_QUERY_KEY,
  whiskersMergeBriefSchema,
  whiskersPullRequestReviewsSchema,
  whiskersRerunAnswerSchema,
  whiskersReviewedRepositoryListSchema,
  whiskersReviewListSchema,
} from '../lib'

const KNOWN = params({ status: KNOWN_REVIEW_STATUSES })
/** A push that was never read is no review of a repository. */
const READ = params({ status: 'pending,running,completed,failed' })

export const whiskersReviewsQuery = () =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews'],
    queryFn: () => fetchWhiskers(`/reviews${KNOWN}`, whiskersReviewListSchema),
  })

/** Every repository that was reviewed, with its last review. */
export const whiskersReviewedRepositoriesQuery = () =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews', 'repositories'],
    queryFn: () => fetchWhiskers(`/repositories${READ}`, whiskersReviewedRepositoryListSchema),
  })

/**
 * Under `reviews`, so the realtime `reviews` topic refreshes the open page with the list. Moving
 * between pushes of one pull request keeps the thread on screen while the next id loads. `retry` is
 * said here because the crumb reads it too, and a refresh takes the options of whoever read last.
 */
export const whiskersPullRequestReviewsQuery = (reviewId: string) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews', reviewId, 'pull-request'],
    queryFn: () =>
      fetchWhiskers(
        `/reviews/${encodeURIComponent(reviewId)}/pull-request${KNOWN}`,
        whiskersPullRequestReviewsSchema,
      ),
    retry: false,
    placeholderData: keepPreviousData,
  })

/**
 * What to look at before merging; a pull request without a completed review has none. For each
 * answer the worker asks GitHub, on the same hourly quota as its reviews.
 */
export const whiskersMergeBriefQuery = ({ owner, repo, prNumber }: PullRequestRef) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews', 'brief', `${owner}/${repo}#${prNumber}`],
    queryFn: () =>
      fetchWhiskers(`/reviews/pr/${owner}/${repo}/${prNumber}/brief`, whiskersMergeBriefSchema),
    meta: { refreshEveryMs: REFRESH_MAX_MS },
  })

/** The worker's answer in its own words, a no included. Rejects only when there was no answer. */
export async function rerunReview(target: PullRequestRef): Promise<RerunAnswer> {
  try {
    return await postWhiskers('/reviews/rerun', target, whiskersRerunAnswerSchema)
  } catch (error) {
    if (!(error instanceof RefusalError)) throw error
    const { state, message } = error
    const refusal = whiskersRerunAnswerSchema.safeParse({ state, message })
    if (refusal.success) return refusal.data
    throw error
  }
}
