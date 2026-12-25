export const LOOP_VERDICTS = ['mergeable', 'needs_changes', 'blocked', 'needs_human'] as const
// `superseded`: closed without a verdict, because a newer push came, the pull request closed, or
// the worker stopped and another attempt at the same push took over.
export const REVIEW_STATUSES = ['pending', 'running', 'completed', 'failed', 'superseded'] as const
/** Still to be reviewed, or being reviewed. */
export const ACTIVE_REVIEW_STATUSES = ['pending', 'running'] as const
/** How the summary of a review starts when its worker stopped before the review was done. */
export const INTERRUPTED_PREFIX = 'Interrupted'

/** `open`: looked at again, and it still holds. `unchecked`: due for a look nobody could take. */
export const FINDING_RECHECKS = ['open', 'unchecked'] as const
/**
 * How a finding was answered on GitHub. `withdrawn`: a coding agent objected, and a second look at
 * the code agreed. `gone`: somebody deleted its comment.
 */
export const FINDING_ANSWERS = ['resolved', 'replied', 'downvoted', 'withdrawn', 'gone'] as const

export const PULL_REQUEST_STATES = ['open', 'closed', 'merged'] as const
/** The most pull requests one page of the list may hold. */
export const PULL_REQUEST_LIST_LIMIT = 100
/**
 * What an open pull request waits for, the most urgent first: a person; the next push, or the review
 * of it; the merge. `unread`: its newest push has no review and none is on its way.
 */
export const PULL_REQUEST_BANDS = ['needs_you', 'in_loop', 'ready', 'unread'] as const
/** How many rounds a listed pull request shows, the last ones. */
export const LISTED_ROUNDS = 5
