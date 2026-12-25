import type { z } from 'zod'
import type {
  PULL_REQUEST_BANDS,
  whiskersPullRequestListSchema,
  whiskersPullRequestReviewsSchema,
  whiskersPullRequestSchema,
  whiskersPullRequestStandingSchema,
  whiskersPullSchema,
  whiskersStackLayerSchema,
} from '../schemas'

export type WhiskersPull = z.infer<typeof whiskersPullSchema>
export type StackLayer = z.infer<typeof whiskersStackLayerSchema>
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
  state: PullRequestState | 'all'
  repository?: string
  /** An organization's; a repository is narrower and wins. */
  owner?: string
  q?: string
  author?: string
  /** Only these, each as `pullRequestRef` writes it. */
  refs?: string[]
}

export type OpenPullRequests = {
  /** The ones that wait for a person first. */
  pulls: WhiskersPullRequest[]
  /** There are more open ones than were read. */
  isCut: boolean
}
