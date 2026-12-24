import type { z } from 'zod'
import type {
  whiskersFindingSchema,
  whiskersHotspotSchema,
  whiskersPullRequestReviewsSchema,
  whiskersReviewDetailSchema,
  whiskersReviewSchema,
} from '../schemas'

export type WhiskersReview = z.infer<typeof whiskersReviewSchema>
export type WhiskersFinding = z.infer<typeof whiskersFindingSchema>
export type WhiskersReviewDetail = z.infer<typeof whiskersReviewDetailSchema>
export type WhiskersPullRequestReviews = z.infer<typeof whiskersPullRequestReviewsSchema>
export type WhiskersHotspot = z.infer<typeof whiskersHotspotSchema>
