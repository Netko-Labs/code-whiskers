import { createLogger } from '@code-whiskers/logger'
import {
  EnvelopeHeaderSchema,
  EnvelopeItemHeaderSchema,
  type SentryEvent,
  SentryEventSchema,
} from '@code-whiskers/whiskers-domain'
import { parseStorable } from '../shared/jsonb'
import { valuesIn } from './body'
import {
  MAX_ENVELOPE_HEADER_BYTES,
  MAX_ENVELOPE_ITEMS,
  MAX_EVENT_BYTES,
  MAX_EVENT_VALUES,
  MAX_ITEM_HEADERS_BYTES,
  NEWLINE,
} from './constants'

const logger = createLogger('whiskers-ingest')

function lineEnd(bytes: Uint8Array, from: number): number {
  const index = bytes.indexOf(NEWLINE, from)
  return index === -1 ? bytes.length : index
}

function jsonOf(bytes: Uint8Array): unknown {
  const isWithinLimits =
    bytes.length <= MAX_EVENT_BYTES && valuesIn(bytes, MAX_EVENT_VALUES) <= MAX_EVENT_VALUES
  if (isWithinLimits) return parseStorable(bytes)
  logger.warn({ bytes: bytes.length }, 'left out: more than an event may be')
  return undefined
}

/** The key in the DSN an envelope names itself. Anybody can send one, so only a short line is read. */
export function envelopeKeyOf(bytes: Uint8Array): string | undefined {
  const end = lineEnd(bytes, 0)
  if (end > MAX_ENVELOPE_HEADER_BYTES) return undefined
  const header = EnvelopeHeaderSchema.safeParse(parseStorable(bytes.subarray(0, end)))
  return (header.success && URL.parse(header.data.dsn)?.username) || undefined
}

/**
 * Envelope header, then (item header, payload) pairs. A payload is `length` bytes when the item
 * header declares it (attachments and replays are binary), else runs to the next newline. Only the
 * `event` item is kept, and handed out unread: Sentry's protocol has at most one in an envelope.
 */
export function eventItemOf(bytes: Uint8Array): Uint8Array | undefined {
  let cursor = lineEnd(bytes, 0) + 1
  let headerBytes = 0
  for (let item = 0; item < MAX_ENVELOPE_ITEMS && cursor < bytes.length; item += 1) {
    const headerEnd = lineEnd(bytes, cursor)
    headerBytes += headerEnd - cursor
    if (headerBytes > MAX_ITEM_HEADERS_BYTES) return undefined
    const header = EnvelopeItemHeaderSchema.safeParse(
      parseStorable(bytes.subarray(cursor, headerEnd)),
    )
    cursor = headerEnd + 1
    if (!header.success) continue

    const { length, type } = header.data
    const payloadEnd = length === undefined ? lineEnd(bytes, cursor) : cursor + length
    if (type === 'event') return bytes.subarray(cursor, payloadEnd)
    cursor = bytes[payloadEnd] === NEWLINE ? payloadEnd + 1 : payloadEnd
  }
  return undefined
}

export function parseStoreEvent(bytes: Uint8Array): SentryEvent | undefined {
  const event = SentryEventSchema.safeParse(jsonOf(bytes))
  return event.success ? event.data : undefined
}
