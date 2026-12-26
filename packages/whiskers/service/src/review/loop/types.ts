import type { Finding, LlmFinding, LoopVerdict } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import type { CheckedBlocker } from '../recheck'
import type { ReviewCoverage } from '../render'
import type { PriorThread, ReviewedFinding } from '../types'

/** What the loop's limits look at, whether from this round in memory or from stored rows. */
export type LoopFinding = Pick<
  ReviewedFinding,
  'severity' | 'fingerprint' | 'sinceRound' | 'recheck'
>

/**
 * `checked` are the open blockers of earlier rounds with what became of each. `previous` holds the
 * findings of every earlier round, the latest first, for the ids they keep; `before` is what the
 * round before this one left open.
 */
export type RoundInput = {
  ref: PrRef
  round: number
  fresh: LlmFinding[]
  repeated: LlmFinding[]
  priorThreads: PriorThread[]
  checked: CheckedBlocker[]
  previous: Finding[]
  before: Finding[]
  isComplete: boolean
  isTooLong: boolean
}

/** What an open thread needs to become a finding of a round again. */
export type CarryInput = Pick<RoundInput, 'ref' | 'round' | 'previous'>

/**
 * `rows` are the findings that stay on the round, `previous` those of every round, latest first, and
 * `answered` the ones of them that were answered or dismissed after their round and are open on none
 * since.
 */
export type ReopenedInput = CarryInput & {
  threads: PriorThread[]
  rows: Finding[]
  answered: Finding[]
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
  body?: string | null
  suggestion?: string | null
  doneWhen?: string | null
  evidence?: string | null
  recheck?: Finding['recheck']
  recheckReason?: string | null
}

export type ContractInput = {
  ref: PrRef
  headSha: string
  round: number
  verdict: LoopVerdict
  fixed: string[]
  withdrawn: string[]
  findings: ContractSource[]
  coverage: ReviewCoverage
  isExplained?: boolean
  remarks: string[]
}

export type FingerprintClaim = (
  identity: string,
  finding: Pick<LlmFinding, 'file' | 'title'>,
) => string
