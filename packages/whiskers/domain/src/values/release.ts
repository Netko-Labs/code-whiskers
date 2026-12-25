export const MAX_VERSION_LENGTH = 200
export const MAX_ENVIRONMENT_LENGTH = 64
export const MAX_ENVIRONMENT_LIST_LENGTH = 400
/** A git object name, abbreviated or full: what a release named by commit looks like. */
export const COMMIT_SHA_PATTERN = /^[0-9a-f]{7,40}$/i
/** A smaller number counts seconds, as `date +%s` does: in milliseconds it lies before 1974. */
export const FIRST_UNIX_MS = 100_000_000_000
/** What a release brought, what came back in it, and what was resolved by it. */
export const RELEASE_ISSUE_LISTS = ['new', 'regressed', 'resolved'] as const
export const DEFAULT_RELEASE_PAGE = 25
export const MAX_RELEASE_PAGE = 100
