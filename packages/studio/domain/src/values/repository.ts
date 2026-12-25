/** What counts as docs until somebody edits it; the reviewer falls back to the same two. */
export const DEFAULT_DOCS_PATHS = ['*.md', 'docs/**'] as const
/** Limits of either list of a repository: its docs paths, and what is not reviewed there. */
export const MAX_PATH_PATTERNS = 30
export const MAX_PATH_PATTERN_LENGTH = 200
