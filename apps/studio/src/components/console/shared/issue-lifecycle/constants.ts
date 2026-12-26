/** Hex this long is a commit, also behind a name; digits alone are the time of a deploy or a build. */
export const COMMIT_AT_END = /(?<=^|[@+])(?=\d*[a-f])[\da-f]{12,}$/i
/** How git shows a commit. */
export const SHORT_SHA_LENGTH = 7
export const TOAST_TITLE_LENGTH = 56
/** The most issues studio takes in one lifecycle or assign request. */
export const MAX_ISSUES_PER_REQUEST = 100
