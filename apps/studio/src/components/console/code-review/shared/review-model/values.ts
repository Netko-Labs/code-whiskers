import type { Tone } from '@/components/shared/status'
import type { FindingSeverity, FindingStatus, PullRequestVerdict, VerdictMeta } from './types'

export const SEVERITY_ORDER: FindingSeverity[] = ['critical', 'high', 'medium', 'low']

export const SEVERITY_RANK: Record<FindingSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

export const SEVERITY_TONE: Record<FindingSeverity, Tone> = {
  critical: 'error',
  high: 'error',
  medium: 'warning',
  low: 'neutral',
}

export const VERDICT_META: Record<PullRequestVerdict, VerdictMeta> = {
  queued: { label: 'Queued', tone: 'info', ring: 'progress' },
  running: { label: 'Reviewing…', tone: 'info', ring: 'running' },
  failed: { label: 'Failed', tone: 'warning', ring: 'broken' },
  superseded: { label: 'Not reviewed', tone: 'neutral', ring: 'dashed' },
  approved: { label: 'Approved', tone: 'resolved', ring: 'closed' },
  changes_requested: { label: 'Changes requested', tone: 'error', ring: 'open' },
  commented: { label: 'Commented', tone: 'warning', ring: 'open' },
}

export const VERDICT_ORDER: PullRequestVerdict[] = [
  'changes_requested',
  'commented',
  'approved',
  'queued',
  'running',
  'failed',
  'superseded',
]

export const FINDING_STATUS_LABEL: Record<FindingStatus, string> = {
  open: 'Open',
  dismissed: 'Dismissed',
  resolved: 'Resolved',
  outdated: 'Outdated',
}

export const FINDING_STATUS_HINT: Record<FindingStatus, string> = {
  open: 'Reported on this push',
  dismissed: 'Dismissed in CodeWhiskers; the reviewer stops raising it',
  resolved: 'Fixed or answered, or a later full review no longer reports it',
  outdated: 'Later pushes were read as deltas and did not report it again',
}

export const EMPTY_COUNTS = { critical: 0, high: 0, medium: 0, low: 0 } as const

/** How the worker opens the summary of a partial review, then names what it left out and why. */
export const PARTIAL_PATTERN = /^Partial review — (\d+) of (\d+) sections/
export const UNREAD_PREFIX = 'Not read in full: '
export const UNANSWERED_FILE = '(no answer from the model)'

/** Mirrors the worker's matcher loosely: a model rewords the same finding on every push. */
export const SAME_TITLE = 0.5
export const NEARBY_TITLE = 0.3
export const LINE_WINDOW = 6

export const TITLE_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'when',
  'can',
  'not',
  'are',
  'but',
  'its',
  'may',
  'will',
  'than',
  'then',
  'only',
])
