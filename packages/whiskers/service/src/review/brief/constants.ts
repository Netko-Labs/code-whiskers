import type { LoopVerdict } from '@code-whiskers/whiskers-domain'

export const BRIEF_MARKER = '<!-- whiskers-merge-brief -->'
/** The loop is over: a person takes it from here. */
export const ENDED_VERDICTS: ReadonlySet<LoopVerdict> = new Set(['mergeable', 'needs_human'])
export const HOTSPOT_LIMIT = 5
export const LIST_LIMIT = 8
export const MEMORY_LIMIT = 5

export const HEADLINE = {
  mergeable: 'Mergeable',
  needs_changes: 'Needs changes',
  blocked: 'Blocked',
  needs_human: 'Needs a human',
} as const

export const HUMAN_REASON = {
  round_limit: 'the coding agent used all 5 rounds without clearing every blocker',
  stalled:
    'two pushes in a row left the same blockers standing: they were checked again and still hold',
  unread: 'the reviewer could not read all of it',
} as const
