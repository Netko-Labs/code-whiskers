/** What counts as docs unless the console says otherwise; a bare name matches in any folder. */
export const DOCS_PATHS = ['*.md', 'docs/**'] as const

/** The check-run title of a push that touched only docs. */
export const DOCS_ONLY_TITLE = 'Docs only, not reviewed'

// GitHub's compare lists at most 300 files; a list that long may be cut, so it is never trusted.
export const COMPARE_FILE_LIMIT = 300
