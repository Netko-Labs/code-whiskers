import type {
  WhiskersFinding,
  WhiskersPull,
  WhiskersReview,
  WhiskersSeverityCounts,
} from '@/integrations/whiskers'
import type { FindingStatus, LoopProgress } from '../../../shared/ring-state'

export type FindingSeverity = WhiskersFinding['severity']

export type ReviewedFinding = {
  finding: WhiskersFinding
  status: FindingStatus
  /** Answered here in the console, which can also bring it back. */
  isDismissed: boolean
  /** Who dismissed it and why, as far as anybody said. */
  dismissal?: string | null
  /** The push that raised it last. */
  reportedBy: WhiskersReview
  /** The push that no longer had it. */
  settledBy: WhiskersReview | null
}

export type FindingClaim = Pick<WhiskersFinding, 'file' | 'line' | 'title' | 'fingerprint'>

export type FileGroup = {
  file: string
  findings: ReviewedFinding[]
  worst: FindingSeverity
}

/** `skipped` of `total` sections of the diff that no model read. */
export type PushCoverage = {
  skipped: number
  total: number
}

/** too_long: no review reads it · no_answer: the model failed on it, and the next review tries again. */
export type UnreadReason = 'too_long' | 'no_answer'

export type UnreadFile = {
  file: string
  reason: UnreadReason | null
}

/** What GitHub and the worker say of the pull request itself. */
export type PullStanding = Pick<WhiskersPull, 'state' | 'isDraft' | 'headSha' | 'band'>

export type LoopReading = {
  pull: PullStanding
  reviews: WhiskersReview[]
  open: WhiskersSeverityCounts
  /** Critical and high findings over all rounds, each once. */
  raised: number
}

/** Why the loop went to a person: the worker's `limitLoop`, told from what it stores. */
export type HandoverReason = 'round_limit' | 'stalled' | 'unread'

/** Where a pull request stands right now. The counts are those of `settled`. */
export type LoopFacts = LoopProgress & {
  critical: number
  suggestions: number
  /** The newest commit anyone told us of. */
  head: string | null
  /** The review the standing is read from. */
  review: WhiskersReview | null
  /** The newest review with a verdict. */
  settled: WhiskersReview | null
  round: number | null
  unread: UnreadFile[]
}

export type LoopSentenceInput = {
  facts: LoopFacts
  /** Reviews are off for the repository, so nothing reads the next push. */
  isPaused?: boolean
  now?: Date
}

/** One review in the history of a pull request. */
export type RoundLine = {
  review: WhiskersReview
  /** Null on a docs-only pass and on a push nobody read: neither is a round. */
  round: number | null
  fixed: number
  withdrawn: number
  raised: number
  isNewest: boolean
}
