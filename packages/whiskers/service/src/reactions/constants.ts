import type { ReactionCommand, ReactionContent } from './types'

export const REACTION_COMMANDS: Record<ReactionContent, ReactionCommand> = {
  '-1': 'ignore',
  rocket: 'fix',
  confused: 'explain',
}

// GitHub sends no webhook for reactions; a minute is quick enough to feel like a button.
export const SCAN_INTERVAL_MS = 60_000
export const FIRST_SCAN_DELAY_MS = 20_000
const DAY_MS = 24 * 60 * 60 * 1000
export const ACTIVE_WINDOW_MS = 3 * DAY_MS
/** How long people still say what they think of the findings on a pull request that closed. */
export const CLOSED_WINDOW_MS = DAY_MS
export const EXPLAIN_PROMPT =
  'Explain why this finding holds, citing the code — or say plainly that it does not.'
export const MAX_ATTEMPTS = 3
export const REACTION_EMOJI: Record<ReactionContent, string> = {
  '-1': '👎',
  rocket: '🚀',
  confused: '😕',
}

/** The latest of them: GitHub answers at most a hundred at once. */
export const MAX_WATCHED_THREADS = 100
export const RESOLVED_QUERY = `query($owner: String!, $repo: String!, $pr: Int!, $size: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) { reviewThreads(last: $size) { nodes { id isResolved } } }
  }
}`
