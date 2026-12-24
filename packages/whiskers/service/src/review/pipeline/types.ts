import type { Review } from '@code-whiskers/whiskers-domain'
import type { PreviousReview } from '../../queries'
import type { ChunkPlan } from '../chunk'
import type { Delta } from '../delta'
import type { PrHead, PrRef } from '../github'
import type { LoopHistory } from '../loop'
import type { ReviewReport } from '../render'
import type {
  ClosedRound,
  Decisions,
  MemoryContext,
  PipelineAttempt,
  RunReviewOptions,
} from '../types'

export type ReadInput = {
  ref: PrRef
  head: PrHead
  review: Review
  options: RunReviewOptions
  chunkChars: number | undefined
}

/**
 * `delta` is null when the whole pull request is read. `leftUnread` are files an earlier review
 * could not read whole and this push gives no reason to try again.
 */
export type ReadingPlan = {
  delta: Delta | null
  plan: ChunkPlan
  leftUnread: string[]
}

/** Everything a review knows before a model is asked. */
export type PullRequestReading = ReadingPlan & {
  diff: string
  context: string
  history: LoopHistory
  previous: PreviousReview | undefined
  decisions: Decisions
  memory: MemoryContext
}

/** What a round leaves for GitHub to say, beside what it already says. */
export type PostInput = {
  ref: PrRef
  headSha: string
  review: Review
  report: ReviewReport
  loop: ClosedRound
  diff: string
  previous: PreviousReview | undefined
  settledCount: number
  attempt: PipelineAttempt
}
