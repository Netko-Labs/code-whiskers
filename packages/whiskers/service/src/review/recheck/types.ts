import type { Finding, LlmFinding, LlmRecheck } from '@code-whiskers/whiskers-domain'
import type { LoopHistory } from '../../queries'
import type { TokenTally } from '../../shared/llm'
import type { Delta, ReadChange } from '../delta'
import type { PrRef } from '../github'
import type { ReviewSession } from '../providers'
import type { FindingText } from '../render'
import type { ProvenLine, ShownFile } from '../ruling'
import type { PriorThread, ShownLine } from '../types'

/**
 * What a round makes of a blocker of an earlier one. Only `fixed` and `withdrawn` let go of it, with
 * the line that shows it, or none when the pull request no longer changes its file. `open` says what
 * is still missing, `unchecked` why nobody could tell, and `raised` that the reviewer found it again.
 */
export type Ruling = LetGo | StillOpen

export type LetGo = {
  outcome: 'fixed' | 'withdrawn'
  reason: string
  proof: ProvenLine | null
}

export type StillOpen = { outcome: 'open' | 'unchecked'; reason: string } | { outcome: 'raised' }

export type RuledThread = {
  thread: PriorThread
  ruling: Ruling
}

/**
 * A blocker nobody answered. `thread` stands where its code is now, `row` is what the last review
 * stored of it, and `raised` what this review's findings say about it.
 */
export type OpenBlocker = {
  thread: PriorThread
  row: Finding | undefined
  /** Lines to look around: its own, else where that stood, and those it was raised on again. */
  around: number[]
  /** Why nobody has to be asked: its file left the pull request, or its conversation is closed. */
  gone: string | null
  raised: LlmFinding[]
}

/** One before anybody knows where its code is now. */
export type Candidate = Pick<OpenBlocker, 'thread' | 'row'>

export type CheckedBlocker = OpenBlocker & RuledThread

/**
 * `rows` are the last review's findings nobody answered, `known` those of every round that ended,
 * `diff` is the whole pull request's, and `before` what is known of the one that review had.
 */
export type BlockerInput = {
  threads: PriorThread[]
  rows: Finding[]
  known: Finding[]
  answered: Finding[]
  raised: LlmFinding[]
  before: ReadChange | null
  delta: Delta | null
  diff: string
}

/** The lines the pull request's diff shows of each of its files. */
export type ShownLines = Map<string, ShownLine[]>

/** A file at the head; `text` is null when only the lines the diff shows of it are known. */
export type HeadSource = {
  text: string | null
  lines: ShownLine[]
}

/** Null for a file that is not there. */
export type SourceReader = (path: string) => Promise<HeadSource | null>

/** What changed since `since`, or in the whole pull request when that is null. */
export type ChangeSince = {
  since: string | null
  text: string
  /** Files that changed as well and had no room. */
  others: string[]
}

/** A blocker as the question puts it, with the round that raised it. */
export type AskedBlocker = OpenBlocker & {
  claim: FindingText & { title: string }
  round: number | null
}

/** All that the answer may rest on; blockers are numbered from 1, in their order. */
export type RecheckQuestion = {
  asked: AskedBlocker[]
  files: ShownFile[]
  missing: string[]
  change: ChangeSince
}

export type RecheckAnswer = LlmRecheck['rulings'][number]

/** Who is asked: the session the review reads with, opened when somebody needs it. */
export type Asking = {
  session: () => Promise<ReviewSession>
  tokens: TokenTally
  /** Ends the review here if it lost its point. */
  checkpoint: () => Promise<void>
}

/** `isUnlisted`: GitHub did not list the conversations, so nobody knows what people answered. */
export type RecheckInput = {
  ref: PrRef
  headSha: string
  blockers: OpenBlocker[]
  isUnlisted: boolean
  history: LoopHistory
  delta: Delta | null
  diff: string
  /** Nothing is known to be new since the last review, neither the author's nor the base branch's. */
  isUnchanged: boolean
  /** What the repository lists as not reviewed. */
  unreviewedPaths: string[]
}
