import type { Finding, LoopVerdict, Review } from '@code-whiskers/whiskers-domain'
import type { StackPlace } from '../../queries'
import type { HumanReason } from '../types'

export type BriefNote = { kind: string; body: string }

/**
 * `isReplaced`: another review of the last round's commit was asked for since, and has no verdict.
 * `dismissed`: findings of the last round the console dismissed, which `findings` leaves out.
 * `waived`: blockers that people settled on GitHub, those among them too that no round has a row of;
 * null when GitHub did not say.
 */
export type BriefInput = {
  pr: string
  isReplaced?: boolean
  place?: StackPlace | null
  reviews: Review[]
  findings: Finding[]
  dismissed?: Finding[]
  waived?: WaivedItem[] | null
}

export type BriefRound = {
  round: number
  head: string
  verdict: LoopVerdict | null
  fixed: string[]
  /** Blockers a later check of the code found to be wrong. */
  withdrawn: string[]
}

export type BriefItem = Pick<
  Finding,
  | 'fingerprint'
  | 'severity'
  | 'title'
  | 'file'
  | 'line'
  | 'doneWhen'
  | 'threadUrl'
  | 'recheck'
  | 'recheckReason'
>

export type WaivedItem = BriefItem & { fingerprint: string }

export type MergeBrief = {
  pr: string
  head: string
  round: number
  verdict: LoopVerdict
  isReplaced: boolean
  humanReason: HumanReason | null
  rounds: BriefRound[]
  open: BriefItem[]
  /** Blockers a person answered, resolved or dismissed: nobody checked whether they are fixed. */
  waived: BriefItem[]
  suggestions: BriefItem[]
  /** Changed files no model read, whole or in part. */
  unread: string[]
  /** What else the reviewer went without, one sentence each. */
  remarks: string[]
  hotspots: { file: string; findings: number }[]
  memory: BriefNote[]
  /** Notes that applied but did not fit what the reviewer is told. */
  memorySkipped: BriefNote[]
  markdown: string
}

export type BriefComment = { id: number; body?: string }

/** What became of the brief's comment; `skipped` while there is none and the loop goes on. */
export type BriefPosting = 'created' | 'edited' | 'unchanged' | 'skipped'
