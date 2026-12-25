import type { AnsweredFinding, Review, ReviewContract } from '@code-whiskers/whiskers-domain'
import type { LoopHistory } from '../../queries'
import type { PrRef } from '../github'
import type { ReviewReport } from '../render'
import type { PriorThread, ReviewedFinding, Suppressed } from '../types'

/** `threads` and `suppressed` are what people decided by now, on GitHub and in the console. */
export type WeighInput = {
  ref: PrRef
  review: Review
  history: LoopHistory
  threads: PriorThread[]
  suppressed: Suppressed[]
}

/**
 * A round weighed again. `answered` are open on it no more, or somebody else has answered them by
 * now; `withdrawn` has the ids of those the bot took back, and `reopened` are to be put back.
 * Findings the console dismissed stay on the review, for the console to bring them back;
 * `dismissed` are those to put back for that.
 */
export type WeighedRound = {
  report: ReviewReport
  contract: ReviewContract
  answered: AnsweredFinding[]
  withdrawn: string[]
  reopened: ReviewedFinding[]
  dismissed: ReviewedFinding[]
  threads: PriorThread[]
  isChanged: boolean
}

/**
 * Why there was nothing to correct yet, or ever: only the first two are worth asking again.
 * `replaced`: the same commit was to be read again, and that review ended without a verdict.
 * `closed`: or GitHub does not show the pull request any more.
 */
export type RecomputeObstacle =
  | 'running'
  | 'unreachable'
  | 'no_review'
  | 'moved'
  | 'replaced'
  | 'closed'

export type Recomputed =
  | { state: 'updated' | 'unchanged'; contract: ReviewContract }
  | { state: RecomputeObstacle }
