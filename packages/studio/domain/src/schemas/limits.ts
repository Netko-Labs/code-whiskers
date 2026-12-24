import { z } from 'zod'
import { MAX_CONCURRENT_REVIEWS_LIMIT, MAX_RETENTION_DAYS } from '../values/limits'
import { SettingOriginSchema } from './setting'

const RetentionDaysSchema = z.number().int().min(1).max(MAX_RETENTION_DAYS).nullable()

/** Null inherits: the worker's env first, then its default. */
export const LimitsSchema = z.object({
  maxConcurrentReviews: z.number().int().min(1).max(MAX_CONCURRENT_REVIEWS_LIMIT).nullable(),
  errorRetentionDays: RetentionDaysSchema,
  /** Log lines and spans; errors are fewer and are kept on their own clock. */
  telemetryRetentionDays: RetentionDaysSchema,
})
export type Limits = z.infer<typeof LimitsSchema>
export type LimitName = keyof Limits

const LimitOriginSchema = SettingOriginSchema.extend({
  value: z.number(),
  /** What applies once the console leaves it unset. */
  fallback: z.number(),
})
export type LimitOrigin = z.infer<typeof LimitOriginSchema>

/** The limits whiskers runs with right now. */
export const WhiskersLimitsSchema = z.object({
  maxConcurrentReviews: LimitOriginSchema,
  errorRetentionDays: LimitOriginSchema,
  telemetryRetentionDays: LimitOriginSchema,
})
export type WhiskersLimits = z.infer<typeof WhiskersLimitsSchema>
