import { z } from 'zod'

const countSchema = z.number().nullable().default(null)

/** Rows stored on one UTC day. Null was never counted, which is not the same as none. */
export const usageDaySchema = z.object({
  day: z.string(),
  events: countSchema,
  logs: countSchema,
  spans: countSchema,
  reviews: countSchema,
  /** What the reviews cost, when a worker adds it and the provider named a price. */
  costUsd: z.number().nullish(),
})

export const usageSchema = z.array(usageDaySchema)
