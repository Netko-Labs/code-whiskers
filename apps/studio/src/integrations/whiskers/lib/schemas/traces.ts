import { z } from 'zod'

export const whiskersTraceSchema = z.object({
  traceId: z.string(),
  rootName: z.string(),
  rootService: z.string(),
  startedAt: z.coerce.date(),
  durationMs: z.number(),
  spans: z.number(),
  errors: z.number(),
})

export const whiskersTraceListSchema = z.array(whiskersTraceSchema)

export const whiskersSpanSchema = z.object({
  spanId: z.string(),
  parentSpanId: z.string().nullable(),
  service: z.string(),
  name: z.string(),
  kind: z.number().default(0),
  status: z.enum(['unset', 'ok', 'error']),
  startTime: z.coerce.date(),
  durationMs: z.number(),
  attributes: z.record(z.string(), z.unknown()).default({}),
  events: z
    .array(
      z.object({
        name: z.string(),
        timestamp: z.coerce.date(),
        attributes: z.record(z.string(), z.unknown()).default({}),
      }),
    )
    .default([]),
})

export const whiskersSpanListSchema = z.array(whiskersSpanSchema)
