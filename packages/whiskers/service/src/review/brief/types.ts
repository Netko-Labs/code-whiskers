import type { Finding, LoopVerdict, Review } from '@code-whiskers/whiskers-domain'
import type { HumanReason } from '../types'

export type BriefNote = { kind: string; body: string }

export type BriefInput = {
  pr: string
  reviews: Review[]
  findings: Finding[]
}

export type BriefRound = {
  round: number
  head: string
  verdict: LoopVerdict | null
  fixed: string[]
}

export type BriefItem = Pick<
  Finding,
  'severity' | 'title' | 'file' | 'line' | 'doneWhen' | 'threadUrl'
>

export type MergeBrief = {
  pr: string
  head: string
  round: number
  verdict: LoopVerdict
  humanReason: HumanReason | null
  rounds: BriefRound[]
  open: BriefItem[]
  suggestions: BriefItem[]
  /** Changed files no model read, whole or in part. */
  unread: string[]
  hotspots: { file: string; findings: number }[]
  memory: BriefNote[]
  /** Notes that applied but did not fit what the reviewer is told. */
  memorySkipped: BriefNote[]
  markdown: string
}

/** What became of the brief's comment; `skipped` while there is none and the loop goes on. */
export type BriefPosting = 'created' | 'edited' | 'unchanged' | 'skipped'
