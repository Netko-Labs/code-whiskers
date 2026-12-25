import { z } from 'zod'

const whiskersEventFrameSchema = z.object({
  file: z.string(),
  function: z.string(),
  line: z.number().nullable(),
  column: z.number().nullable(),
  isInApp: z.boolean(),
  context: z.string().nullable(),
  preContext: z.array(z.string()).default([]),
  postContext: z.array(z.string()).default([]),
  variables: z.record(z.string(), z.unknown()).nullable().default(null),
})

const whiskersEventExceptionSchema = z.object({
  type: z.string().nullable(),
  value: z.string().nullable(),
  mechanism: z.string().nullable().default(null),
  source: z.string().nullable().default(null),
  isHandled: z.boolean().nullable().default(null),
  frames: z.array(whiskersEventFrameSchema),
  totalFrames: z.number(),
})

export const whiskersIssueEventSummarySchema = z.object({
  id: z.string(),
  eventId: z.string().nullable(),
  receivedAt: z.coerce.date(),
  level: z.string(),
  message: z.string(),
  environment: z.string().nullable(),
  release: z.string().nullable(),
})

/** `total` is what is still stored; the issue's own count includes the events that expired. */
export const whiskersIssueEventListSchema = z.object({
  events: z.array(whiskersIssueEventSummarySchema),
  nextCursor: z.string().nullable(),
  total: z.number().optional(),
})

const values = z.record(z.string(), z.unknown())

export const whiskersEventDetailSchema = z.object({
  id: z.string().nullable().default(null),
  eventId: z.string().nullable().default(null),
  prevId: z.string().nullable().default(null),
  nextId: z.string().nullable().default(null),
  receivedAt: z.coerce.date(),
  occurredAt: z.coerce.date().nullable().default(null),
  level: z.string(),
  message: z.string(),
  environment: z.string().nullable(),
  release: z.string().nullable(),
  traceId: z.string().nullable(),
  transaction: z.string().nullable().default(null),
  logger: z.string().nullable().default(null),
  dist: z.string().nullable().default(null),
  serverName: z.string().nullable().default(null),
  platform: z.string().nullable().default(null),
  sdk: z.string().nullable().default(null),
  exceptions: z.array(whiskersEventExceptionSchema).default([]),
  frames: z.array(whiskersEventFrameSchema),
  breadcrumbs: z.array(
    z.object({
      timestamp: z.string().nullable(),
      type: z.string().nullable().default(null),
      category: z.string(),
      level: z.string(),
      message: z.string(),
    }),
  ),
  totalBreadcrumbs: z.number().optional(),
  tags: z.record(z.string(), z.string()),
  user: values.nullable().default(null),
  request: z
    .object({
      method: z.string().nullable(),
      url: z.string().nullable(),
      query: z.string().nullable().default(null),
      headers: values.nullable().default(null),
      cookies: values.nullable().default(null),
      data: z.unknown().default(null),
    })
    .nullable(),
  contexts: z.record(z.string(), values).default({}),
  extra: values.nullable().default(null),
  logs: z.array(
    z.object({
      timestamp: z.coerce.date(),
      level: z.string(),
      service: z.string(),
      message: z.string(),
    }),
  ),
  totalLogs: z.number().optional(),
  hasSpans: z.boolean().default(false),
})
