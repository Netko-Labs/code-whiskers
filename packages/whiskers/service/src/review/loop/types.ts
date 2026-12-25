import type { Finding, LlmFinding, LoopVerdict, Review } from '@code-whiskers/whiskers-domain'
import type { Delta } from '../delta'
import type { PrRef } from '../github'
import type { PriorThread, ReviewedFinding } from '../types'

/** What the loop's limits look at, whether from this round in memory or from stored rows. */
export type LoopFinding = Pick<ReviewedFinding, 'severity' | 'fingerprint' | 'sinceRound'>

/** The completed reviews of a pull request, oldest first, and the findings of all of them. */
export type LoopHistory = {
  reviews: Review[]
  findings: Finding[]
}

/**
 * `rows` are the last review's findings nobody answered, `history` those of every review, `diff` the
 * whole pull request's, and `unseen` the files this read did not get to see whole.
 */
export type EarlierInput = {
  threads: PriorThread[]
  rows: Finding[]
  history: Finding[]
  raised: LlmFinding[]
  delta: Delta | null
  diff: string
  unseen: ReadonlySet<string>
}

export type EarlierBlockers = {
  open: PriorThread[]
  fixed: PriorThread[]
}

/** Neither when nothing is known of it any more, which claims no fix. */
export type JudgedBlocker = { open?: PriorThread; fixed?: PriorThread }

/**
 * `previous` holds the findings of every earlier round, the latest first, for the ids they keep;
 * `before` is what the round before this one left open.
 */
export type RoundInput = {
  ref: PrRef
  round: number
  fresh: LlmFinding[]
  repeated: LlmFinding[]
  priorThreads: PriorThread[]
  earlier: EarlierBlockers
  previous: Finding[]
  before: Finding[]
  isComplete: boolean
  isTooLong: boolean
}

/** What an open thread needs to become a finding of a round again. */
export type CarryInput = Pick<RoundInput, 'ref' | 'round' | 'previous'>

/** `rows` are the findings the round already has, `previous` those of every round, latest first. */
export type ReopenedInput = CarryInput & {
  threads: PriorThread[]
  rows: Finding[]
}

export type FindingIdentity = {
  fingerprint: string
  sinceRound: number
}

/** The fields a contract reads, whether from this round in memory or from stored rows. */
export type ContractSource = Pick<Finding, 'file' | 'line' | 'severity' | 'title'> & {
  fingerprint: string | null
  sinceRound: number | null
  threadUrl: string | null
  doneWhen?: string | null
  evidence?: string | null
}

export type ContractInput = {
  ref: PrRef
  headSha: string
  round: number
  verdict: LoopVerdict
  fixed: string[]
  findings: ContractSource[]
}

export type FingerprintClaim = (
  identity: string,
  finding: Pick<LlmFinding, 'file' | 'title'>,
) => string
