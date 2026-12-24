export const WHISKERS_BASE_PATH = '/v1'
export const WHISKERS_QUERY_KEY = 'whiskers'
/** `/v1/reviews` answers with this many at most: a list this long may not be all of them. */
export const REVIEW_LIST_LIMIT = 500
/** As many as the inbox reads, so the list opens with the rows the console already has. */
export const ISSUE_PAGE_SIZE = 100
/** Whiskers reads at most this many issue ids per request. */
export const ISSUE_ID_BATCH = 100
/** A project id no project has: scopes a read to nothing without dropping the filter. */
export const NO_PROJECT = '-'
/** Commits are being read from GitHub: ask again this often until they land. */
export const COMMIT_SYNC_POLL_MS = 4_000
