/** Several times the largest call a tool takes; a bigger body is refused before it is parsed. */
export const MAX_REQUEST_BYTES = 256 * 1024
/** Validation reports on every element, so a long enough list of wrong ones fills the memory. */
export const MAX_INPUT_ELEMENTS = 1_000

export const MEMORY_SEARCH_LIMIT = 30

export const WAIT_POLL_MS = 5_000

/** GitHub names a fresh push, and whiskers hears of it, well within this. */
export const PUSH_ARRIVAL_MS = 20_000

export const UNREAD_STATUSES =
  'commit statuses could not be read: the GitHub App needs "Commit statuses: read"'

export const READ_ONLY_KEY =
  'This key only reads. Acting takes one with the scope "Review loop and merge", from Settings → API keys.'
