import type { ReactionCommand, ReactionContent } from './types'

export const REACTION_COMMANDS: Record<ReactionContent, ReactionCommand> = {
  '-1': 'ignore',
  rocket: 'fix',
  confused: 'explain',
}

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
// GitHub sends no webhook for reactions; a minute is quick enough to feel like a button.
export const SCAN_INTERVAL_MS = MINUTE_MS
/** For a pull request that has been waiting for days, one that is closed, and one without a finding. */
export const SLOW_SCAN_INTERVAL_MS = 15 * MINUTE_MS
export const FRESH_FOR_MS = 3 * DAY_MS
export const WATCHED_FOR_MS = 30 * DAY_MS
/** How long people still say what they think of the findings on a pull request that closed. */
export const CLOSED_WINDOW_MS = DAY_MS
export const EXPLAIN_PROMPT =
  'Explain why this finding holds, citing the code — or say plainly that it does not.'
export const MAX_ATTEMPTS = 3
/** Somebody without a say when they reacted may have been let in since. */
export const RECONSIDERED_AFTER_MS = 60 * MINUTE_MS
export const REACTION_EMOJI: Record<ReactionContent, string> = {
  '-1': '👎',
  rocket: '🚀',
  confused: '😕',
}

export const PAGE_SIZE = 100
/** Coding agents answer every finding: after many rounds an open one has hundreds of comments behind it. */
export const MAX_COMMENT_PAGES = 10
/** The latest of them: GitHub answers at most a hundred at once. */
export const MAX_WATCHED_THREADS = 100
/** GitHub counts a question by the lists in it, a hundred to a point, and at least one point. */
export const PULLS_PER_QUESTION = 50
