import type { z } from 'zod'
import type {
  PULL_REQUEST_BANDS,
  whiskersPullRequestListSchema,
  whiskersPullRequestReviewsSchema,
  whiskersPullRequestSchema,
  whiskersPullRequestStandingSchema,
  whiskersPullSchema,
  whiskersRoundSchema,
} from '../schemas'

export type WhiskersPull = z.infer<typeof whiskersPullSchema>
export type WhiskersRound = z.infer<typeof whiskersRoundSchema>
export type WhiskersPullRequest = z.infer<typeof whiskersPullRequestSchema>
export type WhiskersPullRequestList = z.infer<typeof whiskersPullRequestListSchema>
export type WhiskersPullRequestReviews = z.infer<typeof whiskersPullRequestReviewsSchema>
export type PullRequestState = z.infer<typeof whiskersPullRequestStandingSchema>['state']
export type PullRequestBand = (typeof PULL_REQUEST_BANDS)[number]

export type PullRequestRef = {
  owner: string
  repo: string
  prNumber: number
}

export type PullRequestListParams = {
  state: PullRequestState
  repository?: string
  q?: string
  author?: string
}
