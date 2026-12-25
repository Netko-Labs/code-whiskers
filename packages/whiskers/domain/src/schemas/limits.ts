import { z } from 'zod'
import { SettingOriginSchema } from './setting'

const InheritedCountSchema = z.number().int().positive().nullable().catch(null)

/** Studio's limits: null or a value this worker cannot use inherits from env. */
export const StudioLimitsSchema = z.object({
  maxConcurrentReviews: InheritedCountSchema,
  errorRetentionDays: InheritedCountSchema,
  telemetryRetentionDays: InheritedCountSchema,
  ingestErrorsPerMinute: InheritedCountSchema,
  ingestTelemetryPerMinute: InheritedCountSchema,
})
export type StudioLimits = z.infer<typeof StudioLimitsSchema>
export type LimitName = keyof StudioLimits

const LimitOriginSchema = SettingOriginSchema.extend({
  value: z.number(),
  /** What applies once the console leaves it unset. */
  fallback: z.number(),
})
export type LimitOrigin = z.infer<typeof LimitOriginSchema>

export const LimitsReportSchema = z.object({
  maxConcurrentReviews: LimitOriginSchema,
  errorRetentionDays: LimitOriginSchema,
  telemetryRetentionDays: LimitOriginSchema,
  ingestErrorsPerMinute: LimitOriginSchema,
  ingestTelemetryPerMinute: LimitOriginSchema,
})
export type LimitsReport = z.infer<typeof LimitsReportSchema>
