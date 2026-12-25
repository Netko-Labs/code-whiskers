import { z } from 'zod'
import { MAX_CONCURRENT_REVIEWS_LIMIT, MAX_INGEST_PER_MINUTE, MAX_RETENTION_DAYS } from '../values'
import { SettingOriginSchema } from './setting'

const RetentionDaysSchema = z.number().int().min(1).max(MAX_RETENTION_DAYS).nullable()
const IngestPerMinuteSchema = z.number().int().min(1).max(MAX_INGEST_PER_MINUTE).nullable()

/** Null inherits: the worker's env first, then its default. */
export const LimitsSchema = z.object({
  maxConcurrentReviews: z.number().int().min(1).max(MAX_CONCURRENT_REVIEWS_LIMIT).nullable(),
  errorRetentionDays: RetentionDaysSchema,
  /** Log lines and spans; errors are fewer and are kept on their own clock. */
  telemetryRetentionDays: RetentionDaysSchema,
  /** What each project may send; past it whiskers turns the rest away. */
  ingestErrorsPerMinute: IngestPerMinuteSchema,
  ingestTelemetryPerMinute: IngestPerMinuteSchema,
})
export type Limits = z.infer<typeof LimitsSchema>
export type LimitName = keyof Limits

/**
 * Only what somebody changed. What is left out stays as it was: another person may have saved it
 * meanwhile, and a tab from before a limit cannot send it.
 */
export const LimitsUpdateSchema = LimitsSchema.partial()
export type LimitsUpdate = z.infer<typeof LimitsUpdateSchema>

const LimitOriginSchema = SettingOriginSchema.extend({
  value: z.number(),
  /** What applies once the console leaves it unset. */
  fallback: z.number(),
})
export type LimitOrigin = z.infer<typeof LimitOriginSchema>

/** The limits whiskers runs with right now; an older one leaves out those it does not have. */
export const WhiskersLimitsSchema = z.object({
  maxConcurrentReviews: LimitOriginSchema,
  errorRetentionDays: LimitOriginSchema,
  telemetryRetentionDays: LimitOriginSchema,
  ingestErrorsPerMinute: LimitOriginSchema.optional(),
  ingestTelemetryPerMinute: LimitOriginSchema.optional(),
})
