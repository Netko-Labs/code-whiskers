export const SECOND_MS = 1_000
export const MINUTE_MS = 60 * SECOND_MS
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS

/** What whiskers calls the newest event it has stored. */
export const LATEST_EVENT = 'latest'
/** Seen within this long, an issue is still happening. */
export const ACTIVE_WINDOW_MS = DAY_MS
/** Breadcrumbs shown at first: the ones right before the error. */
export const RECENT_CRUMBS = 12
/** Log lines shown at first: the ones nearest the error, on either side of it. */
export const NEAREST_LOGS = 12
/** Values of a group shown at first, and frames of ours: a recursion has fifty of the same. */
export const FIRST_FACTS = 12
export const FIRST_FRAMES = 8
/** What a line of the evidence holds on a desktop, to tell a text that would run past its lines. */
export const LINE_CHARS = 80
/** Nobody writes a line this long: past it, the file is a build. */
export const MINIFIED_COLUMN = 500
export const MAX_SPREAD_SHARES = 3
/** Either side of an event, as whiskers reads its logs: a link must show at least the same ones. */
export const LOG_WINDOW_MS = 15 * MINUTE_MS
/** Entries of the activity shown at first, newest first. */
export const RECENT_ACTIVITY = 8
