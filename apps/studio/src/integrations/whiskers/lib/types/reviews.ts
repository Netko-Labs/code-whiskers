import type { z } from 'zod'
import type {
  whiskersFindingSchema,
  whiskersHotspotSchema,
  whiskersPullRequestListSchema,
  whiskersPullRequestReviewsSchema,
  whiskersPullRequestSchema,
  whiskersPullRequestStandingSchema,
  whiskersReviewDetailSchema,
  whiskersReviewSchema,
} from '../schemas'

export type WhiskersReview = z.infer<typeof whiskersReviewSchema>
export type WhiskersFinding = z.infer<typeof whiskersFindingSchema>
export type WhiskersReviewDetail = z.infer<typeof whiskersReviewDetailSchema>
export type WhiskersPullRequestReviews = z.infer<typeof whiskersPullRequestReviewsSchema>
export type WhiskersPullRequest = z.infer<typeof whiskersPullRequestSchema>
export type WhiskersPullRequestList = z.infer<typeof whiskersPullRequestListSchema>
export type PullRequestState = z.infer<typeof whiskersPullRequestStandingSchema>['state']
export type WhiskersHotspot = z.infer<typeof whiskersHotspotSchema>
