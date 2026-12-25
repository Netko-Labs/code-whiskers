import { z } from 'zod'

export const whiskersLogSchema = z.object({
  id: z.number(),
  projectId: z.string(),
  service: z.string(),
  level: z.string(),
  message: z.string(),
  attributes: z.record(z.string(), z.unknown()).default({}),
  traceId: z.string().nullable(),
  spanId: z.string().nullable(),
  environment: z.string().nullable().default(null),
  timestamp: z.coerce.date(),
})

export const whiskersLogListSchema = z.array(whiskersLogSchema)

export const whiskersLogPatternSchema = z.object({
  hash: z.string(),
  projectId: z.string(),
  service: z.string(),
  pattern: z.string(),
  count: z.number(),
  firstSeen: z.coerce.date(),
  lastSeen: z.coerce.date(),
  hourly: z.array(z.number()),
  /** The issue of this project whose message these lines repeat, open or put away. */
  issueId: z.string().nullish(),
  samples: z.array(
    z.object({ timestamp: z.coerce.date(), level: z.string(), message: z.string() }),
  ),
})

export const whiskersLogPatternListSchema = z.array(whiskersLogPatternSchema)
