import { z } from 'zod'

/** One client key: the DSN's username. Any enabled key ingests; a disabled one is refused. */
export const whiskersProjectKeySchema = z.object({
  id: z.string(),
  publicKey: z.string(),
  label: z.string(),
  isEnabled: z.boolean(),
  createdAt: z.coerce.date(),
  lastUsedAt: z.coerce.date().nullable().default(null),
})

/** Requests turned away unread since midnight UTC, and what the project may send in a minute now. */
const whiskersRefusedSchema = z.object({
  errors: z.number(),
  telemetry: z.number(),
  perMinute: z.object({ errors: z.number(), telemetry: z.number() }),
})

export const whiskersProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  repository: z.string().nullable().default(null),
  createdAt: z.coerce.date(),
  keys: z.array(whiskersProjectKeySchema).default([]),
  issues: z.number().default(0),
  openIssues: z.number().optional(),
  /** When an error, a log line and a span last arrived. */
  lastEventAt: z.coerce.date().nullable().default(null),
  lastLogAt: z.coerce.date().nullish(),
  lastSpanAt: z.coerce.date().nullish(),
  /** Null while nothing was; an older worker does not say. */
  refusedToday: whiskersRefusedSchema.nullish(),
})
export const whiskersProjectListSchema = z.array(whiskersProjectSchema)

export const whiskersTestEventSchema = z.object({ issueId: z.string(), eventId: z.string() })

export const whiskersDeletedSchema = z.object({ deleted: z.boolean() })

/** A route's own no, or that of the check in front of it, which says what is wrong with a value. */
export const whiskersErrorBodySchema = z
  .object({ error: z.string(), state: z.string().optional() })
  .or(z.object({ detail: z.string() }).transform(({ detail }) => ({ error: detail, state: null })))
