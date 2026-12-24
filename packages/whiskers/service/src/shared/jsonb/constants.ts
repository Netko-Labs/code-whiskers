/** Postgres stores a value nested by the thousands and then fails every query that opens it. */
export const MAX_VALUE_DEPTH = 100
/** The escapes of what Postgres cannot store: NUL, and half of a surrogate pair. */
export const UNSTORABLE_ESCAPE = /\\u(?:0000|d[89a-f])/i
