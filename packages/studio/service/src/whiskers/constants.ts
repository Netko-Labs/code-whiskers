export const WHISKERS_REFUSED_TOKEN =
  'whiskers refused the console: INTERNAL_TOKEN has to be the same in both apps'

/** Both check what is sent with the same limits, so only two versions of them can disagree. */
export const WHISKERS_REFUSED_UNSAID =
  'Whiskers does not take this. It may run another version than the console'

export const WHISKERS_TIMEOUT_MS = 10_000
/** For calls whiskers answers only after GitHub did, several times over: a merge has 35 seconds. */
export const WHISKERS_GITHUB_TIMEOUT_MS = 40_000
export const WHISKERS_HEALTH_TIMEOUT_MS = 3_000
export const REVIEWER_TEST_TIMEOUT_MS = 120_000
/** A large issue takes the worker seconds to delete. One that takes longer still goes. */
export const ISSUE_DELETION_TIMEOUT_MS = 30_000
export const DECISION_TIMEOUT_MS = 5_000
/** Long enough for a worker that is being replaced by its next version. */
export const DECISION_RETRY_DELAYS_MS = [5_000, 60_000]
export const NEWS_RETRY_MS = 30_000
