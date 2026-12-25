import type {
  Finding,
  PullRequest,
  PullRequestListItem,
  ReviewListItem,
} from '@code-whiskers/whiskers-domain'

/** A pull request with the newest review that reached a verdict. */
export type SettledPull = Pick<PullRequest, 'id' | 'owner' | 'repo'> & {
  settled: ReviewListItem | null
}

/** Without the text of it: a page of the list has thousands of these. */
export type CountedFinding = Pick<
  Finding,
  'id' | 'reviewId' | 'file' | 'title' | 'severity' | 'fingerprint'
>

export type FindingCounts = Pick<PullRequestListItem, 'open' | 'raised'>

export type BandedPull = PullRequest & Pick<PullRequestListItem, 'band'>
