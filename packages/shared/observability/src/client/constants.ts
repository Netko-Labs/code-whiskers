/** Session envelopes are discarded by code-whiskers. */
export const DROPPED_INTEGRATIONS: ReadonlySet<string> = new Set(['BrowserSession'])

/**
 * What browsers say when a page's animation did not run, because the page was left, hidden or resized
 * before: Chromium, then Safari and Firefox. A part that carries a name twice is still reported.
 */
export const IGNORED_ERRORS = [
  /\btransition was (?:skipped|aborted)\b(?!.*duplicate)/i,
  /\b(?:old|skipping|skipped) view ?transition\b/i,
  /\bview transition\b.* timed out\b/i,
]
