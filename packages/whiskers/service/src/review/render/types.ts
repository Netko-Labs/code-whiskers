import type { LlmFinding, LlmReview, Review } from '@code-whiskers/whiskers-domain'

export type Severity = LlmFinding['severity']

/** `failed`: the model did not answer for it. `too_long`: it was never asked. */
export type UnreadReason = 'failed' | 'too_long'

type UnreadFile = {
  file: string
  reason: UnreadReason
}

/** Counted in sections of the diff; `unread` names the files the missing ones belong to. */
export type ReviewCoverage = {
  reviewed: number
  total: number
  unread: UnreadFile[]
}

type CarriedFindings = {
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

/** A note of the team's memory the way a review stores it. */
export type StoredNote = Review['memorySkipped'][number]

/**
 * `model` is null when none was asked. `sameAs`: where the change was read before, and `again` how
 * many of its files were read here once more.
 * `skippedNotes`: team memory for this change that did not fit what the reviewer is told.
 * `remarks`: what else it went without, one sentence each. `unchecked`: why nobody could look, for
 * each blocker of an earlier round that was not checked again.
 */
export type ReviewReport = {
  review: Omit<LlmReview, 'findings'> & { findings: ReportFinding[] }
  model: string | null
  coverage: ReviewCoverage
  sameAs?: string
  again?: number
  carried?: CarriedFindings
  skippedNotes?: StoredNote[]
  remarks?: string[]
  unchecked?: string[]
}
