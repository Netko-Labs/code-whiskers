/** What applies when neither the console nor the env says otherwise. */
export const DEFAULT_LIMITS = {
  maxConcurrentReviews: 3,
  errorRetentionDays: 90,
  telemetryRetentionDays: 7,
  /** What one project may send. A line and a span count one each, and so does a deploy report. */
  ingestErrorsPerMinute: 600,
  ingestTelemetryPerMinute: 30_000,
} as const

export const LIMIT_VARIABLES = {
  maxConcurrentReviews: 'MAX_CONCURRENT_REVIEWS',
  errorRetentionDays: 'ERROR_EVENT_RETENTION_DAYS',
  telemetryRetentionDays: 'TELEMETRY_RETENTION_DAYS',
  ingestErrorsPerMinute: 'INGEST_ERRORS_PER_MINUTE',
  ingestTelemetryPerMinute: 'INGEST_TELEMETRY_PER_MINUTE',
} as const satisfies Record<keyof typeof DEFAULT_LIMITS, string>
