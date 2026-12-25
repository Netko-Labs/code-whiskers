export const RULING_TIMEOUT_MS = 90_000
export const MAX_NAMED_FILES = 4
/** Tries per named file: as written, as the end of a changed file's path, beside the finding. */
export const MAX_NAME_GUESSES = 3
/** A file this long is shown whole, a longer one around the lines in question. */
export const MAX_FILE_CHARS = 12_000
export const MAX_CHANGE_CHARS = 12_000
/** Lines shown on each side, from generous to none, until it fits. */
export const CONTEXT_STEPS = [60, 30, 12, 4, 0] as const
export const NEARBY_LINES = 10
export const MAX_REASON_CHARS = 600
/** A brace or a bare `return` is in every file and proves nothing. */
export const MIN_PROOF_CHARS = 8
