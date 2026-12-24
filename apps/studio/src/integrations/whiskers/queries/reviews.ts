import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { fetchWhiskers, postWhiskers } from '../client'
import {
  WHISKERS_QUERY_KEY,
  whiskersHotspotListSchema,
  whiskersPullRequestReviewsSchema,
  whiskersReviewDetailSchema,
  whiskersReviewListSchema,
  whiskersReviewSchema,
} from '../lib'

/** The worker leaves out what this bundle cannot parse, such as a status added after the tab opened. */
const KNOWN_STATUSES = `status=${whiskersReviewSchema.shape.status.options.join(',')}`

export const whiskersReviewsQuery = () =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews'],
    queryFn: () => fetchWhiskers(`/reviews?${KNOWN_STATUSES}`, whiskersReviewListSchema),
  })

export const whiskersReviewQuery = (reviewId: string) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews', reviewId],
    queryFn: () => fetchWhiskers(`/reviews/${reviewId}`, whiskersReviewDetailSchema),
  })

/**
 * Under `reviews`, so the realtime `reviews` topic refreshes the open page with the list. Moving
 * between pushes of one pull request keeps the thread on screen while the next id loads.
 */
export const whiskersPullRequestReviewsQuery = (reviewId: string) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'reviews', reviewId, 'pull-request'],
    queryFn: () =>
      fetchWhiskers(
        `/reviews/${encodeURIComponent(reviewId)}/pull-request?${KNOWN_STATUSES}`,
        whiskersPullRequestReviewsSchema,
      ),
    placeholderData: keepPreviousData,
  })

export const whiskersHotspotsQuery = () =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'hotspots'],
    queryFn: () => fetchWhiskers('/hotspots', whiskersHotspotListSchema),
  })

export const rerunReview = (target: { owner: string; repo: string; prNumber: number }) =>
  postWhiskers('/reviews/rerun', target, z.object({ queued: z.boolean() }))
