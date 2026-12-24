import { z } from 'zod'

/**
 * A value whiskers runs with and who said so: `console`, `env`, `default`, or `reviewer` for mentions
 * that answer with the reviewer's model.
 */
export const SettingOriginSchema = z.object({
  value: z.union([z.string(), z.number()]).nullable(),
  source: z.string(),
  /** The env variable that is set for it, also while something else wins over it. */
  variable: z.string().nullable(),
})
export type SettingOrigin = z.infer<typeof SettingOriginSchema>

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
