import type { BodyLimits } from './types'

export const NEWLINE = 0x0a
export const OPEN_BRACE = 0x7b
export const OPEN_BRACKET = 0x5b
export const MIB = 1024 * 1024
/** As sent and unpacked: a phone puts its screenshot beside the event, and a 413 loses both. */
export const MAX_ENVELOPE_BYTES = 20 * MIB
export const EVENT_BODY_LIMITS: BodyLimits = {
  sent: MAX_ENVELOPE_BYTES,
  decoded: MAX_ENVELOPE_BYTES,
}
/** Its first line: an id, a time, the SDK's name and a DSN. */
export const MAX_ENVELOPE_HEADER_BYTES = 16 * 1024
/** Those of all its items together. One has a type, a length and at most a file's name. */
export const MAX_ITEM_HEADERS_BYTES = 64 * 1024
/** Sentry's own limit for an event, so its SDKs keep to it. */
export const MAX_EVENT_BYTES = 1 * MIB
/** Its objects and lists. An SDK cuts a stack and its variables at a few thousand. */
export const MAX_EVENT_VALUES = 100_000
/** What `/store` takes, where the body is the event, and more than a deploy report ever needs. */
export const STORE_BODY_LIMITS: BodyLimits = {
  sent: MAX_EVENT_BYTES,
  decoded: MAX_EVENT_BYTES,
  values: MAX_EVENT_VALUES,
}
/** An SDK sends a handful, broken lines included. */
export const MAX_ENVELOPE_ITEMS = 1_000
/** A client may pack a body and a proxy once more; each layer past that only costs an unpacking. */
export const MAX_ENCODINGS = 2
/** Sentry's "infer the IP server-side" placeholder: every browser sends it, so it names nobody. */
export const AUTO_IP_ADDRESS = '{{auto}}'
/** `last_used_at` is a hint for a human, so ingest writes it at most once a minute per key. */
export const KEY_TOUCH_INTERVAL_MS = 60_000
/** Postgres refuses an index entry over a third of a page, about 2.7 kB; the project id needs room. */
export const MAX_KEY_BYTES = 2_000
export const KEY_HEAD_LENGTH = 200
/** Messages that agree for this long are the same error, and the patterns have to stop somewhere. */
export const MAX_KEY_TEXT = 10_000
export const MAX_ISSUE_TITLE = 1_000
/** A template may name one value as often as it likes, so what is put into it is bounded. */
export const MAX_FILLED_VALUES = 20
export const MAX_FILLED_VALUE_CHARS = 1_000
/** What an event that said nothing is called, in the list as in an alert. Issues are grouped by it. */
export const UNTITLED_EVENT = 'Unknown event'
/** Short enough that "receiving" is true when it is read, long enough to be no load. */
export const PROJECT_TOUCH_INTERVAL_MS = 10_000
