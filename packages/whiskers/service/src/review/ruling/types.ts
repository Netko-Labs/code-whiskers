import type { ContractFinding } from '@code-whiskers/whiskers-domain'

/** What a second look at a finding came to; `failed` when it settled nothing. */
export type RulingOutcome = 'stands' | 'withdrawn' | 'failed'

/** One the bot told on the finding's thread; `isOnFix`: an agent had called it fixed, not wrong. */
export type PastRuling = {
  outcome: RulingOutcome
  round: number
  isOnFix?: boolean
}

/** Code somebody points at in words: a file, and its lines when they name any. */
export type NamedPlace = {
  path: string
  lines: number[]
}

/** What a coding agent says against a finding; `comment` is the finding's own on the thread. */
export type Dispute = {
  finding: ContractFinding
  comment: string
  agent: string
  message: string
}

export type ShownFile = {
  path: string
  text: string
}

/**
 * All a ruling is made on: code at the head around the finding and the places the objection names,
 * `missing` for those the repository does not have, and what the pull request changes in the file.
 */
export type RulingInput = Dispute & {
  files: ShownFile[]
  missing: string[]
  change: string
}

/** What a ruling says shows it; `line` is where it says the quote stands. */
export type QuotedProof = {
  file: string
  line: number | null
  evidence: string | null
}

export type ProvenLine = {
  file: string
  line: number
  headSha: string
}

/** `unproven`: a withdrawal whose line is not in the code, which settles nothing. */
export type Ruled =
  | { outcome: 'stands'; reason: string }
  | { outcome: 'withdrawn'; reason: string; proof: ProvenLine }
  | { outcome: 'unproven' }
