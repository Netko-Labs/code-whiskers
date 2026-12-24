import { z } from 'zod'
import { MAX_EVENT_ID, MAX_EVENT_LEVEL, MAX_EVENT_NAME } from '../values'

/**
 * Loose mirror of the Sentry event payload: unknown keys pass through into `payload` and only the
 * fields we index are typed. SDKs vary wildly, so an odd field reads as absent and never costs the
 * event it came with.
 */
const TextSchema = z.union([
  z.string(),
  z.number().transform(String),
  z.boolean().transform(String),
])
const LooseTextSchema = TextSchema.nullish().catch(undefined)

/** Environments, releases and levels are index keys and filters: short, and never blank. */
const nameSchema = (max: number) =>
  LooseTextSchema.transform(
    (value) => value?.trim().slice(0, max).toWellFormed() || undefined,
  ).optional()

export const SentryExceptionSchema = z.looseObject({
  type: LooseTextSchema,
  /** Anything can be thrown: an object keeps its JSON as the text. */
  value: TextSchema.nullish().catch(({ value }) => JSON.stringify(value)),
})
export type SentryException = z.infer<typeof SentryExceptionSchema>

const ExceptionListSchema = z
  .array(SentryExceptionSchema.nullable().catch(null))
  .transform((values) => values.filter((value) => value !== null))

export const SentryFrameSchema = z.looseObject({
  filename: z.string().nullish(),
  abs_path: z.string().nullish(),
  module: z.string().nullish(),
  function: z.string().nullish(),
  colno: z.number().nullish().catch(undefined),
  in_app: z.boolean().nullish(),
})
export type SentryFrame = z.infer<typeof SentryFrameSchema>

// Parsed apart from the event so a malformed stacktrace never drops the event itself.
export const SentryStacktraceSchema = z.looseObject({
  frames: z.array(SentryFrameSchema).optional(),
})

/** `message` is the template with its placeholders, `formatted` what it read like that one time. */
const SentryMessageSchema = z.looseObject({ message: LooseTextSchema, formatted: LooseTextSchema })

export const SentryEventSchema = z.looseObject({
  event_id: LooseTextSchema.transform((id) =>
    id && id.length <= MAX_EVENT_ID ? id : undefined,
  ).optional(),
  level: nameSchema(MAX_EVENT_LEVEL),
  message: z.union([TextSchema, SentryMessageSchema]).nullish().catch(undefined),
  logentry: SentryMessageSchema.nullish().catch(undefined),
  exception: z
    .union([z.looseObject({ values: ExceptionListSchema.optional() }), ExceptionListSchema])
    .nullish()
    .catch(undefined),
  environment: nameSchema(MAX_EVENT_NAME),
  release: nameSchema(MAX_EVENT_NAME),
  fingerprint: z
    .array(LooseTextSchema)
    .transform((parts) => parts.filter((part) => part !== null && part !== undefined))
    .nullish()
    .catch(undefined),
})
export type SentryEvent = z.infer<typeof SentryEventSchema>

export const EnvelopeItemHeaderSchema = z.looseObject({
  type: z.string(),
  length: z.number().int().nonnegative().optional(),
})
export type EnvelopeItemHeader = z.infer<typeof EnvelopeItemHeaderSchema>
