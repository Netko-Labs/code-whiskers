import { DAY_MS, MINUTE_MS } from '@/shared/format-date'

/** What whiskers calls the newest event it has stored. */
export const LATEST_EVENT = 'latest'
/** Seen within this long, an issue is still happening. */
export const ACTIVE_WINDOW_MS = DAY_MS
/** An SDK sends within seconds. Past this the event waited, for a connection or for the next start. */
export const LATE_MS = 5 * MINUTE_MS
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
