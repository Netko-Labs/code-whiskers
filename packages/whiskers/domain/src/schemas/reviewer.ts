import { z } from 'zod'
import { REVIEW_EFFORTS, REVIEW_PROVIDERS, REVIEWER_ROLES } from '../values/reviewer'
import { StudioLimitsSchema } from './limits'

export const ReviewProviderSchema = z.enum(REVIEW_PROVIDERS)
export type ReviewProviderId = z.infer<typeof ReviewProviderSchema>

export const ReviewEffortSchema = z.enum(REVIEW_EFFORTS)

/** Presence only: a credential's value never leaves the worker. */
export const ReviewerCredentialSchema = z.object({
  name: z.string(),
  isSet: z.boolean(),
})

export const ReviewerExecutableSchema = z.object({
  name: z.string(),
  path: z.string().nullable(),
  source: z.enum(['env', 'bundled', 'path', 'sdk', 'missing']),
})

export const ReviewerStatusSchema = z.object({
  provider: ReviewProviderSchema,
  model: z.string(),
  isAgentic: z.boolean(),
  credentials: z.array(ReviewerCredentialSchema),
  executable: ReviewerExecutableSchema.nullable(),
  problems: z.array(z.string()),
})
export type ReviewerStatus = z.infer<typeof ReviewerStatusSchema>

/** Who answers mentions and fix requests; not always the provider that reviews. */
export const MentionStatusSchema = z.object({
  provider: ReviewProviderSchema,
  model: z.string(),
  credentials: z.array(ReviewerCredentialSchema),
  problems: z.array(z.string()),
})
export type MentionStatus = z.infer<typeof MentionStatusSchema>

/** The reviewer, and whatever else has to work for the bot to answer; `problems` covers it all. */
export const ReviewerReportSchema = ReviewerStatusSchema.extend({
  /** Null when findings post unchecked. */
  checker: z.object({ model: z.string() }).nullable(),
  mention: MentionStatusSchema,
  /** Every provider key, whichever of them is in use. */
  keys: z.array(ReviewerCredentialSchema),
})
export type ReviewerReport = z.infer<typeof ReviewerReportSchema>

const ReviewerAnswerSchema = z.object({
  provider: ReviewProviderSchema,
  model: z.string(),
  isOk: z.boolean(),
  latencyMs: z.number(),
  error: z.string().nullable(),
})

export const ReviewerCheckSchema = ReviewerAnswerSchema.extend({ role: z.enum(REVIEWER_ROLES) })
export type ReviewerCheck = z.infer<typeof ReviewerCheckSchema>

/** One check per role; `isOk` and `error` speak for all of them. */
export const ReviewerTestResultSchema = ReviewerAnswerSchema.extend({
  checks: z.array(ReviewerCheckSchema),
})
export type ReviewerTestResult = z.infer<typeof ReviewerTestResultSchema>

const InheritedModelSchema = z.string().trim().min(1).nullable().catch(null)

/** Studio's `/api/internal/reviewer`: null or a value this worker cannot use inherits from env. */
export const StudioReviewerSchema = z.object({
  settings: z.object({
    provider: ReviewProviderSchema.nullable().catch(null),
    model: InheritedModelSchema,
    verifyModel: InheritedModelSchema,
    mentionProvider: ReviewProviderSchema.nullable().catch(null),
    mentionModel: InheritedModelSchema,
    effort: ReviewEffortSchema.nullable().catch(null),
    maxTurns: z.number().int().positive().nullable().catch(null),
    maxBudgetUsd: z.number().positive().nullable().catch(null),
  }),
  credentials: z.record(z.string(), z.string()).catch({}),
  /** An older studio leaves it out. */
  limits: StudioLimitsSchema.optional(),
})
export type StudioReviewer = z.infer<typeof StudioReviewerSchema>
