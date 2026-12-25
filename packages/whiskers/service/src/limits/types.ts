/** Days a row is kept after it arrived. */
export interface RetentionDays {
  errors: number
  telemetry: number
}

/** What one project may send in a minute: errors, and log lines and spans together. */
export interface IngestLimits {
  errors: number
  telemetry: number
}
