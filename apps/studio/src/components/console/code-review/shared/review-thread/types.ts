import type { PullRequestRef, WhiskersPull, WhiskersReview } from '@/integrations/whiskers'
import type { LoopFacts, ReviewedFinding, RoundLine } from '../review-model'

/** One pull request: where it stands now, and its findings as of one of its reviews. */
export type ReviewThread = {
  slug: string
  target: PullRequestRef
  title: string
  /** What GitHub said last; null for reviews older than that is kept. */
  pull: WhiskersPull | null
  latest: WhiskersReview
  selected: WhiskersReview
  /** The push the findings are of; null before the first one was read. */
  basis: WhiskersReview | null
  facts: LoopFacts
  entries: ReviewedFinding[]
  rounds: RoundLine[]
  /** Only the newest hundred reviews come along: how many are older than those. */
  olderCount: number
  /** What people call the bot by on GitHub. */
  botHandle: string
}

export type ReviewThreadProps = {
  thread: ReviewThread
}

export type ReviewThreadState = {
  status: 'loading' | 'missing' | 'failed' | 'ready'
  thread: ReviewThread | null
  /** It is on screen, but the last refresh did not go through. */
  isOutOfDate: boolean
  retry: () => void
}

export type FindingToggle = ((entry: ReviewedFinding) => void) | null
