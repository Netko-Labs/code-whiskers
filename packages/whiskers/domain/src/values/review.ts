export const LOOP_VERDICTS = ['mergeable', 'needs_changes', 'blocked', 'needs_human'] as const
// `superseded`: closed without a verdict, because a newer push came, the pull request closed, or
// the worker stopped and another attempt at the same push took over.
export const REVIEW_STATUSES = ['pending', 'running', 'completed', 'failed', 'superseded'] as const
/** Still to be reviewed, or being reviewed. */
export const ACTIVE_REVIEW_STATUSES = ['pending', 'running'] as const
/** How the summary of a review starts when its worker stopped before the review was done. */
export const INTERRUPTED_PREFIX = 'Interrupted'

export const PULL_REQUEST_STATES = ['open', 'closed', 'merged'] as const
/** The most pull requests one page of the list may hold. */
export const PULL_REQUEST_LIST_LIMIT = 100
