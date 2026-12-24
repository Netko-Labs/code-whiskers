import {
  EnvelopeItemHeaderSchema,
  type SentryEvent,
  SentryEventSchema,
} from '@code-whiskers/whiskers-domain'
import { MAX_NESTING, NEWLINE } from './constants'

const decoder = new TextDecoder()

/** A NUL or half a surrogate pair: valid in JSON, always as an escape, and refused by Postgres. */
const UNSTORABLE = /\\u(?:0000|d[89a-f])/i

function lineEnd(bytes: Uint8Array, from: number): number {
  const index = bytes.indexOf(NEWLINE, from)
  return index === -1 ? bytes.length : index
}

/** Brackets inside its texts count too: being wrong costs a walk through the value, nothing else. */
function isNestedTooDeep(text: string): boolean {
  let level = 0
  for (let i = 0; i < text.length && level <= MAX_NESTING; i += 1) {
    if (text[i] === '{' || text[i] === '[') level += 1
    else if (text[i] === '}' || text[i] === ']') level -= 1
  }
  return level > MAX_NESTING
}

const storableText = (text: string) => text.replaceAll('\0', '').toWellFormed()

function storable(value: unknown, level = 0): unknown {
  if (typeof value === 'string') return storableText(value)
  if (value === null || typeof value !== 'object') return value
  if (level > MAX_NESTING) return '…'
  if (Array.isArray(value)) return value.map((entry) => storable(entry, level + 1))
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [storableText(key), storable(entry, level + 1)]),
  )
}

function safeJson(bytes: Uint8Array): unknown {
  try {
    const text = decoder.decode(bytes)
    const value: unknown = JSON.parse(text)
    return UNSTORABLE.test(text) || isNestedTooDeep(text) ? storable(value) : value
  } catch {
    return undefined
  }
}

/**
 * Envelope header, then (item header, payload) pairs. A payload is `length` bytes when the item
 * header declares it (attachments and replays are binary), else runs to the next newline. Only
 * `event` items are kept.
 */
export function parseEnvelope(raw: Uint8Array | string): SentryEvent[] {
  const bytes = typeof raw === 'string' ? new TextEncoder().encode(raw) : raw
  const events: SentryEvent[] = []

  let cursor = lineEnd(bytes, 0) + 1
  while (cursor < bytes.length) {
    const headerEnd = lineEnd(bytes, cursor)
    const header = safeJson(bytes.subarray(cursor, headerEnd))
    cursor = headerEnd + 1
    const itemHeader = header ? EnvelopeItemHeaderSchema.safeParse(header) : undefined
    if (!itemHeader?.success) continue

    const { length, type } = itemHeader.data
    const payloadEnd = length === undefined ? lineEnd(bytes, cursor) : cursor + length
    const payload = bytes.subarray(cursor, payloadEnd)
    cursor = bytes[payloadEnd] === NEWLINE ? payloadEnd + 1 : payloadEnd
    if (type !== 'event') continue
    const event = SentryEventSchema.safeParse(safeJson(payload))
    if (event.success) events.push(event.data)
  }
  return events
}

export function parseStoreEvent(bytes: Uint8Array): SentryEvent | undefined {
  const event = SentryEventSchema.safeParse(safeJson(bytes))
  return event.success ? event.data : undefined
}
