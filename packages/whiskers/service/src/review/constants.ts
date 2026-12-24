/** The check run the reviewer posts on every head it reviews. */
export const CHECK_NAME = 'code-whiskers review'
/**
 * How long someone who is waiting gives GitHub to say where a pull request stands. They hang up after
 * ten seconds, and should hear before that it is GitHub who does not answer.
 */
export const GITHUB_ANSWER_MS = 8_000
