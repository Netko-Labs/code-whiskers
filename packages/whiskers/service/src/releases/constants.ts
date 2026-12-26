/** `last_seen` is written at most this often per release; the first sighting is never delayed. */
export const RELEASE_TOUCH_INTERVAL_MS = 60_000
/** Newest commits kept per release; each one is a GitHub call for its files. */
export const MAX_RELEASE_COMMITS = 50
export const COMMIT_FETCH_CONCURRENCY = 5
export const MAX_COMMIT_FILES = 100
/** Releases searched backwards for the one the commit range starts from. */
export const PREVIOUS_RELEASE_LOOKBACK = 10
/** A failed sync is retried by a later read only after this long. */
export const SYNC_RETRY_MS = 10 * 60_000
/**
 * The commit a version is or ends in. Digits alone are the time of a deploy or count builds, but
 * seven of them can be git's short form; behind a `+` a phone app has its build number.
 */
export const COMMIT_IN_VERSION = /(?:^|[@+])((?=\d*[a-f])[\da-f]{7,40}|(?<!\+)\d{7})$/i
/** Trailing path segments a frame and a changed file must share to count as the same file. */
export const SUSPECT_MIN_SEGMENTS = 2
export const COMPILED_EXTENSION = /\.[cm]?jsx?$/
export const SOURCE_EXTENSION = /\.(?:[cm]?ts|tsx|jsx)$/
/** Where a compiler puts what it found in `src`. */
export const BUILD_FOLDERS = new Set(['dist', 'build', 'out', 'lib'])
export const MAX_SUSPECT_COMMITS = 5
