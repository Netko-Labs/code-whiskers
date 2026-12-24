import type { LlmFinding, LlmReview } from '@code-whiskers/whiskers-domain'

export type ReviewTarget = {
  owner: string
  repo: string
  headSha: string
}

/** `failed`: the model did not answer for it. `too_long`: it was never asked. */
export type UnreadReason = 'failed' | 'too_long'

export type UnreadFile = {
  file: string
  reason: UnreadReason
}

/** Counted in sections of the diff; `unread` names the files the missing ones belong to. */
export type ReviewCoverage = {
  reviewed: number
  total: number
  unread: UnreadFile[]
}

export type CarriedFindings = {
  open: number
  settled: number
}

/** A finding as rendered; one that has been through a round carries its stable id. */
export type ReportFinding = LlmFinding & {
  fingerprint?: string
  sinceRound?: number
}

/** What a finding's comment says about itself, read back from GitHub. */
export type FindingIdentity = {
  fingerprint?: string
  round?: number
  category?: string
}

/** A comment's visible text, and the HTML comments that end it. */
export type SplitComment = {
  said: string
  hidden: string
}

/** The parts of a finding its comment holds below the title. */
export type FindingText = {
  body: string
  suggestion: string | null
  doneWhen: string | null
}

/** `skippedRules`: team rules for this change that did not fit what the reviewer is told. */
export type ReviewReport = {
  review: Omit<LlmReview, 'findings'> & { findings: ReportFinding[] }
  model: string
  coverage: ReviewCoverage
  carried?: CarriedFindings
  skippedRules?: string[]
}
