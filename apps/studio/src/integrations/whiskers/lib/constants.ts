export const WHISKERS_BASE_PATH = '/v1'
export const WHISKERS_QUERY_KEY = 'whiskers'
export const PULL_REQUEST_PAGE_SIZE = 50
/** The most `/v1/pull-requests` puts on a page, and how many such pages the inbox reads. */
export const PULL_REQUEST_BATCH = 100
export const OPEN_PULL_REQUEST_BATCHES = 5
/** Pull requests asked for by name in one address: a name has up to 150 characters. */
export const PULL_REQUEST_REF_BATCH = 50
/** As many as the inbox reads, so the list opens with the rows the console already has. */
export const ISSUE_PAGE_SIZE = 100
/** Whiskers reads at most this many issue ids per request. */
export const ISSUE_ID_BATCH = 100
export const RELEASE_PAGE_SIZE = 50
export const RELEASE_REST_PAGE_SIZE = 50
/** A project id no project has: scopes a read to nothing without dropping the filter. */
export const NO_PROJECT = '-'
/** The longest name the worker takes. */
export const PROJECT_NAME_MAX = 80
/** Commits are being read from GitHub: ask again this often until they land. */
export const COMMIT_SYNC_POLL_MS = 4_000
/** Sliding windows move in sixtieths of their length: a minute for an hour, 24 for a day. */
export const WINDOW_GRAINS = 60
export const REFRESH_CHART_MAX_MS = 15_000
/** Names in a menu, and windows that are over, change too rarely to follow every line. */
export const REFRESH_MAX_MS = 60_000
/** A new name is worth noticing soon, but an error rarely brings one. */
export const REFRESH_ENVIRONMENTS_MS = 10_000
