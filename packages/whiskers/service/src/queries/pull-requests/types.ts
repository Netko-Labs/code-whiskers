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

/** `layer` counts from 1 at the bottom of `stack`, with those already merged; null when unknown. */
export type StackPlace = { stack: number; layer: number | null }

/** `reviewId` is its newest review, null before the first. */
export type StackLayer = Pick<PullRequest, 'number' | 'title'> & { reviewId: string | null }

/** Null at the ends of a stack, outside of one, and for a layer GitHub never told us of. */
export type LayersBeside = { layerBelow: StackLayer | null; layerAbove: StackLayer | null }
