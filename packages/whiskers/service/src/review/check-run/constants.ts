export const ANNOTATION_LEVEL = {
  low: 'notice',
  medium: 'warning',
  high: 'failure',
  critical: 'failure',
} as const

// The Checks API accepts at most 50 annotations per update.
export const MAX_ANNOTATIONS = 50

/** GitHub's limit for the summary of a check. */
export const MAX_SUMMARY_CHARS = 65_535
/** The times of a check have whole seconds. */
export const A_SECOND_MS = 1_000
/** The end of a run that has none yet: after all others. */
export const STILL_OPEN = Number.MAX_SAFE_INTEGER
