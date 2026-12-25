import type { GithubPullRequest, Review } from '@code-whiskers/whiskers-domain'
import type { githubAppOctokit } from '../../github-access'
import type { RecordedPullRequest } from '../../mutations'
import type { TokenTally } from '../../shared/llm'
import type { PrHead, PrRef } from '../github'
import type { RepositorySettings, ReviewRequest } from '../types'

/** A review this process is working on. */
export type Flight = {
  review: Review
  /** Its pull request under the name GitHub uses now. */
  ref: PrRef
  tokens: TokenTally
  /** Ends the wait before the next attempt, to look again whether the review is still wanted. */
  wake: () => void
  /** Its verdict is on the way to GitHub, and the review seconds from done. */
  isPosting: boolean
}

/** GitHub's answer about a pull request, and the row that now holds it. */
export type PullRequestNews = RecordedPullRequest & {
  github: GithubPullRequest
}

export type PreparedReview = {
  head: PrHead
  settings: RepositorySettings
  /** No part of the diff may be passed over for being read before, */
  isWholeDiff: boolean
  /** and not all of it either. */
  isAsked: boolean
}

/**
 * What a webhook asks for beyond being remembered. `whole_diff`: the commits are the same, but
 * what they are compared with changed.
 */
export type WantedReview = 'none' | 'push' | 'whole_diff'

/** A pull request whose check is to run again on a commit, and its last review there, if it had one. */
export type PressedPull = { ref: PrRef; headSha: string; review?: Review }

/** What GitHub says of it now, or why it said nothing. */
export type AskedPull = PressedPull &
  ({ news: PullRequestNews; error?: undefined } | { news?: undefined; error: unknown })

export type CheckRerun = ReviewRequest & { prNumber: number }

export type AppOctokit = NonNullable<ReturnType<typeof githubAppOctokit>>

/** One attempt of GitHub to deliver a webhook; attempts of one event share a `guid`. */
export type WebhookDelivery = {
  id: number | bigint
  guid: string
  event: string
  action: string | null
  deliveredAt: number
  statusCode: number
}

/** An event none of whose attempts, oldest first, got through. */
export type LostEvent = {
  attempts: WebhookDelivery[]
  last: WebhookDelivery
}
