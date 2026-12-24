import { z } from 'zod'
import { SETTING_SOURCES } from '../values/setting'

/** A value in force and who said so. */
export const SettingOriginSchema = z.object({
  value: z.union([z.string(), z.number()]).nullable(),
  source: z.enum(SETTING_SOURCES),
  /** The env variable that is set for it, also while something else wins over it. */
  variable: z.string().nullable(),
})
export type SettingOrigin = z.infer<typeof SettingOriginSchema>

/** Every value the reviewer runs with that the console can set. */
export const ReviewerOriginsSchema = z.object({
  provider: SettingOriginSchema,
  model: SettingOriginSchema,
  verifyModel: SettingOriginSchema,
  mentionProvider: SettingOriginSchema,
  mentionModel: SettingOriginSchema,
  effort: SettingOriginSchema,
  maxTurns: SettingOriginSchema,
  maxBudgetUsd: SettingOriginSchema,
})
export type ReviewerOrigins = z.infer<typeof ReviewerOriginsSchema>
