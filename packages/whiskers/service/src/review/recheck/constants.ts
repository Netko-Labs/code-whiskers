/** Asked about in one round. The rest stay open, and the review says that nobody looked. */
export const MAX_CHECKED = 12
/** Files looked up for one question, by whatever name. */
export const MAX_SHOWN_FILES = 16
/** Places that the words of a blocker, and of whoever answered it, add to its own. */
export const MAX_NAMED_PLACES = 3
export const MAX_CODE_CHARS = 40_000
export const MAX_CHANGE_CHARS = 20_000
export const MAX_CLAIM_CHARS = 1_500
/** Of each answer to a blocker; what a coding agent says over MCP is never longer. */
export const MAX_WORDS_CHARS = 2_000
export const MAX_REASON_CHARS = 600
export const MAX_NAMED_FILES = 60
/** Rounds whose commit is tried as the start of "what changed since", at two requests each. */
export const MAX_BASES = 3
/** A shorter quote is in every file, and says nothing about where the code went. */
export const MIN_QUOTE_CHARS = 12
