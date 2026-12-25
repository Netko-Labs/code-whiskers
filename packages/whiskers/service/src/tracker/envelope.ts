import { createLogger } from '@code-whiskers/logger'
import {
  EnvelopeItemHeaderSchema,
  type SentryEvent,
  SentryEventSchema,
} from '@code-whiskers/whiskers-domain'
import { parseStorable } from '../shared/jsonb'
import { holdsMoreThan } from './body'
import { MAX_ENVELOPE_ITEMS, MAX_EVENT_BYTES, MAX_EVENT_VALUES, NEWLINE } from './constants'

const logger = createLogger('whiskers-ingest')

function lineEnd(bytes: Uint8Array, from: number): number {
  const index = bytes.indexOf(NEWLINE, from)
  return index === -1 ? bytes.length : index
}

function jsonOf(bytes: Uint8Array): unknown {
  const isWithinLimits = bytes.length <= MAX_EVENT_BYTES && !holdsMoreThan(MAX_EVENT_VALUES, bytes)
  if (isWithinLimits) return parseStorable(bytes)
  logger.warn({ bytes: bytes.length }, 'left out: more than an event may be')
  return undefined
}

/**
 * Envelope header, then (item header, payload) pairs. A payload is `length` bytes when the item
 * header declares it (attachments and replays are binary), else runs to the next newline. Only the
 * `event` item is kept: Sentry's protocol has at most one in an envelope.
 */
export function parseEnvelope(raw: Uint8Array | string): SentryEvent | undefined {
  const bytes = typeof raw === 'string' ? new TextEncoder().encode(raw) : raw

  let cursor = lineEnd(bytes, 0) + 1
  for (let item = 0; item < MAX_ENVELOPE_ITEMS && cursor < bytes.length; item += 1) {
    const headerEnd = lineEnd(bytes, cursor)
    const header = jsonOf(bytes.subarray(cursor, headerEnd))
    cursor = headerEnd + 1
    const itemHeader = header ? EnvelopeItemHeaderSchema.safeParse(header) : undefined
    if (!itemHeader?.success) continue

    const { length, type } = itemHeader.data
    const payloadEnd = length === undefined ? lineEnd(bytes, cursor) : cursor + length
    const payload = bytes.subarray(cursor, payloadEnd)
    cursor = bytes[payloadEnd] === NEWLINE ? payloadEnd + 1 : payloadEnd
    const event = type === 'event' ? parseStoreEvent(payload) : undefined
    if (event) return event
  }
  return undefined
}

export function parseStoreEvent(bytes: Uint8Array): SentryEvent | undefined {
  const event = SentryEventSchema.safeParse(jsonOf(bytes))
  return event.success ? event.data : undefined
}
