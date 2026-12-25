/** The check run the reviewer posts on every head it reviews. */
export const CHECK_NAME = 'code-whiskers review'
/**
 * How long someone who is waiting gives GitHub to say where a pull request stands. They hang up after
 * ten seconds, and should hear before that it is GitHub who does not answer.
 */
export const GITHUB_ANSWER_MS = 8_000
/** Of a thousand dismissals each: a stop for a studio that never ends its list. */
export const MAX_SUPPRESSION_PAGES = 50
/** GitHub's compare lists no more files than this: a list that long may be cut, so none trusts it. */
export const COMPARE_FILE_LIMIT = 300
