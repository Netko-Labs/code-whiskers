export const MINUTE_MS = 60_000
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS
export const WEEK_MS = 7 * DAY_MS
/** A decision this fresh happened `just now`, not `0s ago`. */
export const JUST_NOW_MS = 10_000
/** A hex string this long is a commit sha; seven characters is how git shows one. */
export const SHA_LENGTH = 12
export const SHORT_SHA_LENGTH = 7
export const TOAST_TITLE_LENGTH = 56
/** The most issues studio takes in one lifecycle or assign request. */
export const MAX_ISSUES_PER_REQUEST = 100
