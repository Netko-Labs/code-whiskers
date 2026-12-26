/** The check run the reviewer posts on every head it reviews. */
export const CHECK_NAME = 'code-whiskers review'
/** GitHub's list of conversations can be a moment behind what GitHub has just taken. */
export const LISTED_WITHIN_MS = 60_000
/**
 * How long someone who is waiting gives GitHub to say where a pull request stands. They hang up after
 * ten seconds, and should hear before that it is GitHub who does not answer.
 */
export const GITHUB_ANSWER_MS = 8_000
/** GitHub creates the check runs of a push some seconds after it: none at first says nothing yet. */
export const CI_BEGINS_WITHIN_MS = 60_000
/** Reviewed commits asked for their CI, at two requests each, when none ran on the newest. */
export const MAX_CI_LOOK_BACK = 3
/** Of a thousand dismissals each: a stop for a studio that never ends its list. */
export const MAX_SUPPRESSION_PAGES = 50
/** Of a finding nobody ignored on GitHub. */
export const DISMISSED_IN_CONSOLE = 'dismissed in the console'
/** GitHub's compare lists no more files than this: a list that long may be cut, so none trusts it. */
export const COMPARE_FILE_LIMIT = 300
/** Its diff between two commits has no limit, so it is only asked for up to so many changed lines. */
export const MAX_COMPARED_LINES = 200_000
/** How long GitHub may take over all layers below one in its stack: each takes several questions. */
export const LAYERS_ANSWER_MS = 15_000

/** The last comments of people under a finding that a model is told. They share the room of one. */
export const MAX_REMARKS = 5
