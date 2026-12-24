import { z } from 'zod'

export const whiskersServiceSchema = z.object({
  service: z.string(),
  logs: z.number(),
  logErrors: z.number(),
  spans: z.number(),
  spanErrors: z.number(),
  p50Ms: z.number().nullable(),
  p95Ms: z.number().nullable(),
  lastSeen: z.coerce.date().nullable(),
  environments: z.array(z.string()).default([]),
})

export const whiskersServiceListSchema = z.array(whiskersServiceSchema)
