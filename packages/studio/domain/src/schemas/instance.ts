import { z } from 'zod'
import { WhiskersLimitsSchema } from './limits'
import { ReviewerOriginsSchema } from './setting'

export const INSTANCE_NAME_MAX = 60

export const InstanceSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Give the instance a name.')
    .max(INSTANCE_NAME_MAX, `Keep it under ${INSTANCE_NAME_MAX} characters.`),
})
export type InstanceSettings = z.infer<typeof InstanceSettingsSchema>

/** What whiskers' `/health` answers; anything else counts as unreachable. */
export const WhiskersHealthBodySchema = z.object({
  status: z.string(),
  release: z.string().nullish(),
  environment: z.string().nullish(),
  checks: z.object({ token: z.boolean().nullish() }).nullish(),
})
export type WhiskersHealthBody = z.infer<typeof WhiskersHealthBodySchema>

/** How whiskers says no: a route in words of its own, the check in front of it in `detail`. */
export const WhiskersRefusalSchema = z
  .object({ error: z.string().min(1) })
  .or(z.object({ detail: z.string().min(1) }).transform(({ detail }) => ({ error: detail })))

const HeldCredentialsSchema = z.array(z.object({ name: z.string(), isSet: z.boolean() }))

/**
 * What whiskers' `/internal/reviewer` answers: credentials are presence flags, never values. The
 * top level is the reviewer, but `problems` covers its checker and mentions too. An older whiskers
 * leaves the optional fields out.
 */
export const WhiskersReviewerSchema = z.object({
  provider: z.string(),
  model: z.string(),
  isAgentic: z.boolean(),
  credentials: HeldCredentialsSchema,
  executable: z
    .object({ name: z.string(), path: z.string().nullable(), source: z.string() })
    .nullable(),
  problems: z.array(z.string()),
  /** What people call it by on GitHub. */
  botHandle: z.string().optional(),
  /** Null when findings post unchecked. */
  checker: z.object({ model: z.string() }).nullish(),
  /** Who answers mentions and fix requests, on a provider of its own. */
  mention: z
    .object({
      provider: z.string(),
      model: z.string(),
      credentials: HeldCredentialsSchema,
      problems: z.array(z.string()),
    })
    .optional(),
  /** Every provider key the worker holds, from studio or its env, whichever provider is in use. */
  keys: HeldCredentialsSchema.optional(),
  /** What to do so that it can act on GitHub, and so that GitHub's webhooks get in. */
  github: z
    .object({ app: z.string().nullable(), webhooks: z.string().nullable() })
    .optional()
    .catch(undefined),
  origins: ReviewerOriginsSchema.optional().catch(undefined),
  limits: WhiskersLimitsSchema.optional().catch(undefined),
})
export type WhiskersReviewer = z.infer<typeof WhiskersReviewerSchema>

const ReviewerAnswerSchema = z.object({
  provider: z.string(),
  model: z.string(),
  isOk: z.boolean(),
  latencyMs: z.number(),
  error: z.string().nullable(),
})

/** `isOk` and `error` speak for every check; `role` is `reviewer`, `checker` or `mentions`. */
export const WhiskersReviewerTestSchema = ReviewerAnswerSchema.extend({
  checks: z.array(ReviewerAnswerSchema.extend({ role: z.string() })).optional(),
})
export type WhiskersReviewerTest = z.infer<typeof WhiskersReviewerTestSchema>
