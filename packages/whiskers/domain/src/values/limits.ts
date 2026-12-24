/** What applies when neither the console nor the env says otherwise. */
export const DEFAULT_LIMITS = {
  maxConcurrentReviews: 3,
  errorRetentionDays: 90,
  telemetryRetentionDays: 7,
} as const

export const LIMIT_VARIABLES = {
  maxConcurrentReviews: 'MAX_CONCURRENT_REVIEWS',
  errorRetentionDays: 'ERROR_EVENT_RETENTION_DAYS',
  telemetryRetentionDays: 'TELEMETRY_RETENTION_DAYS',
} as const satisfies Record<keyof typeof DEFAULT_LIMITS, string>
