import { z } from 'zod'

export const TELEMETRY_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const
export const TRACE_SORTS = ['recent', 'slowest'] as const
export const LOG_PAGE_SIZE = 200
export const TRACE_PAGE_SIZE = 100

/** Null means nothing was ever sent, not that nothing is left. */
export const whiskersLatestTelemetrySchema = z.object({
  lastLogAt: z.coerce.date().nullable(),
  lastSpanAt: z.coerce.date().nullable(),
})

export const whiskersLogVolumeSchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  stepMs: z.number(),
  buckets: z.array(
    z.object({
      start: z.coerce.date(),
      error: z.number(),
      warn: z.number(),
      info: z.number(),
      debug: z.number(),
    }),
  ),
})

export const whiskersTraceContextSchema = z.object({
  logs: z.number(),
  errors: z.array(
    z.object({
      eventId: z.string(),
      issueId: z.string(),
      title: z.string(),
      level: z.string(),
      receivedAt: z.coerce.date(),
      count: z.number().optional(),
    }),
  ),
  /** How many issues the trace ran into; `errors` holds the first of them. */
  issues: z.number().optional(),
  /** How many it has, also past those the trace is read up to. */
  spans: z.number().optional(),
})

const servicePointSchema = z.object({
  start: z.coerce.date(),
  requests: z.number(),
  errors: z.number(),
  p50Ms: z.number().nullable(),
  p95Ms: z.number().nullable(),
  logs: z.number().default(0),
  logErrors: z.number().default(0),
})

const serviceRunSchema = z.object({
  environment: z.string().nullable(),
  version: z.string().nullable(),
  lastSeen: z.coerce.date(),
})

export const whiskersServiceStatsSchema = z.object({
  service: z.string(),
  requests: z.number(),
  errors: z.number(),
  p50Ms: z.number().nullable(),
  p95Ms: z.number().nullable(),
  logs: z.number(),
  logErrors: z.number(),
  lastSeen: z.coerce.date().nullable(),
  owner: z.string().nullable().default(null),
  repositories: z.array(z.string()).default([]),
  runs: z.array(serviceRunSchema).default([]),
  points: z.array(servicePointSchema),
})

export const whiskersServiceStatsPageSchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  stepMs: z.number(),
  services: z.array(whiskersServiceStatsSchema),
  /** How many reported; `services` holds the busiest of them. */
  total: z.number().optional(),
})
