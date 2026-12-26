import type {
  AnsweredFinding,
  Finding,
  PullRequest,
  Review,
  ReviewListItem,
} from '@code-whiskers/whiskers-domain'
import type { BandedPull, LayersBeside } from '../pull-requests'

export type ReviewWithFindings = {
  review: Review
  findings: Finding[]
}

/** `findings` are open; `answered` are no more, since people answered them on GitHub. */
export type StoredReview = ReviewWithFindings & { answered: AnsweredFinding[] }

/** The completed reviews of a pull request, oldest first, and the findings of all of them. */
export type LoopHistory = {
  reviews: Review[]
  findings: Finding[]
}

/** `dismissedAs`: what the console keeps its dismissals under, each `file:title` of some round. */
type OnPage<F extends Finding> = F & { dismissedAs: string[] }

/** The reviewed pushes of a pull request, newest first; `total` also counts those left out. */
export type PullRequestReviews = {
  /** Null for a review older than the table, or when another repository has the name by now. */
  pull: (Omit<BandedPull, 'stackDueAt'> & LayersBeside) | null
  pushes: ReviewListItem[]
  findings: OnPage<Finding>[]
  /** Raised by one of the pushes, and answered on GitHub after it was read. */
  answered: OnPage<AnsweredFinding>[]
  total: number
}

/** The newest review row of a pull request, whatever became of it, and GitHub's side of it. */
export type NewestAttempt = {
  attempt: Review | null
  pull: PullRequest | null
}

export type ReviewedRepository = Pick<Review, 'owner' | 'repo'> & { lastReview: ReviewListItem }

/** `reviewedAt` is when the reviewer last had its say there, or last began to. */
export type WatchedPullRequest = {
  owner: string
  repo: string
  prNumber: number
  isOpen: boolean
  reviewedAt: Date
}
