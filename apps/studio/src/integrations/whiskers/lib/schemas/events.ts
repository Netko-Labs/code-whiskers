import { z } from 'zod'

export const whiskersIssueEventSummarySchema = z.object({
  id: z.string(),
  eventId: z.string().nullable(),
  receivedAt: z.coerce.date(),
  level: z.string(),
  message: z.string(),
  environment: z.string().nullable(),
  release: z.string().nullable(),
})

export const whiskersIssueEventListSchema = z.object({
  events: z.array(whiskersIssueEventSummarySchema),
  nextCursor: z.string().nullable(),
})

export const whiskersEventDetailSchema = z.object({
  id: z.string().nullable().default(null),
  eventId: z.string().nullable().default(null),
  prevId: z.string().nullable().default(null),
  nextId: z.string().nullable().default(null),
  receivedAt: z.coerce.date(),
  level: z.string(),
  message: z.string(),
  environment: z.string().nullable(),
  release: z.string().nullable(),
  traceId: z.string().nullable(),
  frames: z.array(
    z.object({
      file: z.string(),
      function: z.string(),
      line: z.number().nullable(),
      column: z.number().nullable(),
      isInApp: z.boolean(),
      context: z.string().nullable(),
    }),
  ),
  breadcrumbs: z.array(
    z.object({
      timestamp: z.string().nullable(),
      type: z.string().nullable().default(null),
      category: z.string(),
      level: z.string(),
      message: z.string(),
    }),
  ),
  tags: z.record(z.string(), z.string()),
  request: z.object({ method: z.string().nullable(), url: z.string().nullable() }).nullable(),
  logs: z.array(
    z.object({
      timestamp: z.coerce.date(),
      level: z.string(),
      service: z.string(),
      message: z.string(),
    }),
  ),
})
