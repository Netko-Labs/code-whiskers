import { z } from 'zod'

export const whiskersInstanceSchema = z.object({
  telemetryRetentionDays: z.number().default(7),
  errorEventRetentionDays: z.number().default(90),
  databaseBytes: z.number(),
  stores: z.array(
    z.object({
      table: z.string(),
      bytes: z.number(),
      rows: z.number(),
      isEstimate: z.boolean(),
      oldest: z.coerce.date().nullable(),
    }),
  ),
  activity: z.object({
    reviews24h: z.number(),
    reviews7d: z.number(),
    failed7d: z.number(),
    inFlight: z.number(),
    /** How many ever finished. */
    completedReviews: z.number().optional(),
    medianReviewSeconds: z.number().nullable(),
    events24h: z.number(),
    events7d: z.number(),
  }),
  reviewer: z
    .object({
      model: z.string().nullable(),
      meteredReviews7d: z.number(),
      inputTokens7d: z.number(),
      outputTokens7d: z.number(),
      reasoningTokens7d: z.number(),
      costUsd7d: z.number().nullish(),
      pricedReviews7d: z.number().optional(),
      turnsPerReview7d: z.number().nullish(),
    })
    .nullable()
    .default(null),
})
