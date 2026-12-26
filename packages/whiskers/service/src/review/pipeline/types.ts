import type { AnsweredFinding, LlmFinding, LlmReview, Review } from '@code-whiskers/whiskers-domain'
import type { LoopHistory, ReviewWithFindings } from '../../queries'
import type { TokenTally } from '../../shared/llm'
import type { ChunkPlan } from '../chunk'
import type { PrContext } from '../context'
import type { LeftOut } from '../conventions'
import type { ChangeOfCommit, Delta, ReadChange } from '../delta'
import type { PrHead, PrRef } from '../github'
import type { Asking } from '../recheck'
import type { ReviewCoverage, ReviewReport } from '../render'
import type { ClosedRound, Decisions, MemoryContext } from '../types'

/** Carried across attempts of one review, so a retry never repeats what is already done. */
export type PipelineAttempt = {
  /** Whoever takes the review over can tell the round. */
  isStored: boolean
  /** GitHub's id of this review; null while it has none, undefined when nobody knows whether it has. */
  postedAs: number | null | undefined
  /** The threads of earlier blockers have their answers. */
  isAnswered: boolean
  /** Ends the review here if it lost its point: asked before money is spent and before posting. */
  checkpoint: (next: 'model' | 'post') => Promise<void>
  /** Gives GitHub the time to push what it is about to rebase, which ends the review too. */
  waitForRebase: () => Promise<void>
}

/**
 * `force`: the last review is no base to read only what was pushed since. `isAsked`: somebody asked
 * for this reading, so it is one also when nothing changed. `isDocsOnly`: what the author pushed is
 * not read, and only the blockers left open are checked again. So it is when all of that is in
 * `docsPaths`, whatever a merge brought beside it. `unreviewedPaths`: what the repository lists as
 * not reviewed.
 */
export type RunReviewOptions = {
  force?: boolean
  isAsked?: boolean
  isDocsOnly?: boolean
  docsPaths?: string[]
  unreviewedPaths: string[]
}

/**
 * A round that is weighed and can be told. `deltaFrom` is the last reviewed commit when only what
 * changed since it was read, `settledCount` how many findings people had answered already, and
 * `diff` what new ones can be anchored on, null in a round read back from its row.
 */
export type PipelineResult = {
  report: ReviewReport
  merged: LlmReview
  deltaFrom: string | null
  loop: ClosedRound
  memoryApplied: Review['memoryApplied']
  memorySkipped: Review['memorySkipped']
  previous: ReviewWithFindings | undefined
  answered: AnsweredFinding[]
  settledCount: number
  diff: string | null
  /** The change the verdict is about, as its row keeps it. */
  readChange: Review['readChange']
}

export type ReadInput = {
  ref: PrRef
  head: PrHead
  review: Review
  options: RunReviewOptions
  chunkChars: number | undefined
}

export type PlanInput = Pick<ReadInput, 'ref' | 'head' | 'options' | 'chunkChars'> &
  ChangeOfCommit & {
    previous: ReviewWithFindings | undefined
  }

/**
 * `delta` is null when the whole pull request is read. `again` are the files to be read again, for
 * the base branch changed them as well since they were read, and `tookBack` those of them where the
 * push took back a part of the change. `leftUnread` are files an earlier review could not read whole
 * and this push gives no reason to try again. `leftOut` are those nobody reads because the repository
 * lists them, of the whole pull request. `change` is what the row keeps.
 */
export type ReadingPlan = {
  delta: Delta | null
  again: string[]
  tookBack: string[]
  plan: ChunkPlan
  leftUnread: string[]
  leftOut: string[]
  change: ReadChange | null
}

/** Everything a review knows before a model is asked. */
export type PullRequestReading = ReadingPlan & {
  diff: string
  context: string
  history: LoopHistory
  previous: ReviewWithFindings | undefined
  decisions: Decisions
  memory: MemoryContext
  remarks: string[]
  unreviewedPaths: string[]
}

/** What did not reach the reviewer. `conventions` is null when nobody could look for any. */
export type ReadingGaps = {
  isMemoryUnread: boolean
  liveErrors: number
  conventions: LeftOut[] | null
  isDescriptionCut: boolean
  conversation: PrContext['left'] & { isUnread: boolean }
  /** Changed files nobody opened: the repository lists them as not reviewed, by these patterns. */
  leftOut: string[]
  leftOutBy: string[]
  /** And those whose folder passes for one of build output. */
  takenForOutput: string[]
}

/** What models are asked about, and what bounds the asking. */
export type AskInput = {
  ref: PrRef
  headSha: string
  review: Review
  read: PullRequestReading
  tokens: TokenTally
  attempt: PipelineAttempt
}

/** What a review read and found, and whom it can ask about the blockers of earlier rounds. */
export type SettleInput = {
  ref: PrRef
  headSha: string
  review: Review
  read: PullRequestReading
  raised: LlmFinding[]
  coverage: ReviewCoverage
  asking: Asking
}

/** `answered` is what people settled since the round before, for this one to keep. */
export type SettledRound = {
  loop: ClosedRound
  answered: AnsweredFinding[]
  settledCount: number
}

/** `raw` is what the reviewer said, before the round counted what stands. */
export type Weighed = SettledRound & {
  raw: LlmReview
  coverage: ReviewCoverage
}
