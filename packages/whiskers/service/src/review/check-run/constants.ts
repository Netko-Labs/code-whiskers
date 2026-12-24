export const ANNOTATION_LEVEL = {
  low: 'notice',
  medium: 'warning',
  high: 'failure',
  critical: 'failure',
} as const

// The Checks API accepts at most 50 annotations per update.
export const MAX_ANNOTATIONS = 50
