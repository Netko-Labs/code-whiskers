import type { Limits } from '@code-whiskers/studio-domain'

export const LIMITS_KEY = 'instance.limits'

export const INHERITED_LIMITS: Limits = {
  maxConcurrentReviews: null,
  errorRetentionDays: null,
  telemetryRetentionDays: null,
  ingestErrorsPerMinute: null,
  ingestTelemetryPerMinute: null,
}
