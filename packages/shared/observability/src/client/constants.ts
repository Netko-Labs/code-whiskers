/** Session envelopes are discarded by code-whiskers. */
export const DROPPED_INTEGRATIONS: ReadonlySet<string> = new Set(['BrowserSession'])

/** What the browser says when a page is left before its animation ran. */
export const IGNORED_ERRORS = ['Transition was skipped']
