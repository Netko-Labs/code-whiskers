import type { BodyLimits } from './types'

export const NEWLINE = 0x0a
export const MIB = 1024 * 1024
export const MAX_COMPRESSED_BODY_BYTES = 1 * MIB
export const MAX_DECOMPRESSED_BODY_BYTES = 20 * MIB
export const EVENT_BODY_LIMITS: BodyLimits = {
  sent: MAX_COMPRESSED_BODY_BYTES,
  decoded: MAX_DECOMPRESSED_BODY_BYTES,
}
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
export const UNTITLED_EVENT = 'Unknown event'
/** Short enough that "receiving" is true when it is read, long enough to be no load. */
export const PROJECT_TOUCH_INTERVAL_MS = 10_000
