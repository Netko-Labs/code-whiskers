import type { Severity } from './types'

export const SEVERITY_ORDER: readonly Severity[] = ['critical', 'high', 'medium', 'low']
export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}
export const BLOCKING_SEVERITIES: ReadonlySet<Severity> = new Set(['high', 'critical'])
export const BOT_NAME = 'CodeWhiskers'
export const MAX_TABLE_ROWS = 25
export const MAX_HIGHLIGHTS = 8
export const MAX_NAMED_NOTES = 10
export const MAX_FAILURE_CHARS = 500
export const REACTION_HINT = '<sub>React 👎 to dismiss · 🚀 to fix · 😕 to explain</sub>'
/** Under a finding that blocks, where a plain reply is no answer. */
export const REPLY_HINT = '<sub>A plain reply leaves it open, and the next review weighs it.</sub>'
export const FINDING_MARKER = /<!-- whiskers-finding (wf_[0-9a-f]+) round=(\d+) -->/
export const FIXED_REPLY = /^Fixed in [0-9a-f]{7,40}\./
/** Hidden in that reply since it is written only once GitHub has closed the thread. */
export const FIXED_MARKER = '<!-- whiskers-fixed -->'
/** The same where GitHub kept it open: without it, one closed before reads as opened again. */
export const LEFT_OPEN_MARKER = '<!-- whiskers-left-open -->'
/**
 * Hidden in what the bot says on a thread it closed, or opened again, on the console's word, or
 * closed although the console could not record why.
 */
export const CONSOLE_MARKER = /<!-- whiskers-console (dismissed|restored|unrecorded) -->/
export const DISMISSED_MARKER = '<!-- whiskers-console dismissed -->'
export const RESTORED_MARKER = '<!-- whiskers-console restored -->'
export const UNRECORDED_MARKER = '<!-- whiskers-console unrecorded -->'
/** Hidden in the bot's answer to a coding agent that disputed the finding: once a round will do. */
export const RULING_MARKER = /<!-- whiskers-ruling (stands|withdrawn|failed) round=(\d+) -->/
/** The four verdicts in words, on GitHub, in alerts and in the console (`roundRing`) alike. */
export const LOOP_HEADLINE = {
  mergeable: 'Ready to merge',
  needs_changes: 'Needs changes',
  blocked: 'Blocked',
  needs_human: 'Needs a person',
} as const
// GitHub caps a review and a check run's `output.text` at 65535 characters.
export const MAX_TEXT_CHARS = 60_000
