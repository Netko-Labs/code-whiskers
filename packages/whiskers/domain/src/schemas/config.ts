import { z } from 'zod'
import { ReviewEffortSchema, ReviewProviderSchema } from './reviewer'

export const WhiskersConfigSchema = z.object({
  app: z.object({
    dev: z.boolean(),
    port: z.number(),
    webBaseUrl: z.string(),
    internalToken: z.string(),
  }),
  db: z.object({
    url: z.string(),
  }),
  github: z.object({
    token: z.string(),
    webhookSecret: z.string(),
    appId: z.string(),
    appPrivateKey: z.string(),
    botHandle: z.string(),
  }),
  openrouter: z.object({
    apiKey: z.string(),
  }),
  openai: z.object({
    apiKey: z.string(),
  }),
  aiGateway: z.object({
    apiKey: z.string(),
  }),
  review: z.object({
    provider: ReviewProviderSchema,
    model: z.string().min(1),
    effort: ReviewEffortSchema,
    maxTurns: z.number().int().positive(),
    timeoutMs: z.number().int().positive(),
    maxBudgetUsd: z.number().positive().optional(),
    claudeExecutable: z.string().optional(),
    verifyModel: z.string().optional(),
    maxConcurrentReviews: z.number().int().positive(),
  }),
  mention: z.object({
    provider: ReviewProviderSchema,
    model: z.string(),
  }),
  telemetry: z.object({
    retentionDays: z.number().int().positive(),
    errorEventRetentionDays: z.number().int().positive(),
  }),
  ingest: z.object({
    errorsPerMinute: z.number().int().positive(),
    telemetryPerMinute: z.number().int().positive(),
  }),
  observability: z.object({
    serviceName: z.string(),
    release: z.string(),
    environment: z.string(),
    dsn: z.string().optional(),
  }),
})
export type WhiskersConfig = z.infer<typeof WhiskersConfigSchema>
