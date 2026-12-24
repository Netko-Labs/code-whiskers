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
  /** After the trace began; finer than `startTime`, which stops at whole milliseconds. */
  offsetMs: z.number().optional(),
  durationMs: z.number(),
  environment: z.string().nullable().default(null),
  version: z.string().nullable().default(null),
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

const traceFiguresShape = {
  count: z.number(),
  errors: z.number(),
  p50Ms: z.number().nullable(),
  p95Ms: z.number().nullable(),
}

export const whiskersTraceStatsSchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  stepMs: z.number(),
  ...traceFiguresShape,
  slowestMs: z.number().nullable(),
  points: z.array(z.object({ start: z.coerce.date(), ...traceFiguresShape })),
})
