import type {
  PullRequest,
  PullRequestListItem,
  ReviewListItem,
} from '@code-whiskers/whiskers-domain'

/** A pull request with the newest review that reached a verdict. */
export type SettledPull = Pick<PullRequest, 'id' | 'owner' | 'repo'> & {
  settled: ReviewListItem | null
}

export type FindingCounts = Pick<PullRequestListItem, 'open' | 'raised'>

export type BandedPull = PullRequest & Pick<PullRequestListItem, 'band'>
