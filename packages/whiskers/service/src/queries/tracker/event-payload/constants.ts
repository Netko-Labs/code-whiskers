export const MAX_EXCEPTIONS = 20
export const MAX_FRAMES = 100
/** What the JavaScript SDKs keep themselves. */
export const MAX_CRUMBS = 100
export const MAX_KEYS = 200
/** Per value of a context: enough to read, and a megabyte of JSON in `extra` stays in the database. */
export const MAX_VALUE_CHARS = 10_000
export const MAX_CRUMB_CHARS = 2_000
/** For a text that is cut at the end, once nothing in it is to hide any more. */
export const WHOLE = Number.POSITIVE_INFINITY
