export const LOOP_VERDICTS = ['mergeable', 'needs_changes', 'blocked', 'needs_human'] as const
// `superseded`: a newer push arrived first, so this one was closed without a verdict.
export const REVIEW_STATUSES = ['pending', 'running', 'completed', 'failed', 'superseded'] as const

export const PULL_REQUEST_STATES = ['open', 'closed', 'merged'] as const
