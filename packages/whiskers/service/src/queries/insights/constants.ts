import { DAY_MS, HOUR_MS, MINUTE_MS } from '../../shared/time'

export const HOTSPOT_WINDOW_MS = 90 * DAY_MS
export const HOTSPOT_DIRECTORY_DEPTH = 3
export const CODEOWNERS_PATHS = ['.github/CODEOWNERS', 'CODEOWNERS', 'docs/CODEOWNERS']
export const CODEOWNERS_KEPT_MS = HOUR_MS
/** How long a GitHub that did not say who owns what is left alone. */
export const CODEOWNERS_RETRY_MS = 5 * MINUTE_MS
// Counting an unbounded telemetry table exactly would scan it; past this, the planner's estimate.
export const EXACT_COUNT_LIMIT = 100_000
export const STORES = [
  { table: 'review', oldest: 'created_at' },
  { table: 'finding', oldest: 'created_at' },
  { table: 'issue', oldest: 'first_seen' },
  { table: 'event', oldest: 'received_at' },
  { table: 'project', oldest: 'created_at' },
  { table: 'log_line', oldest: 'timestamp' },
  { table: 'span', oldest: 'start_time' },
] as const
export const LOG_PATTERN_WINDOW_HOURS = 24
export const LOG_PATTERN_SCAN_LIMIT = 5_000
export const LOG_PATTERN_LIMIT = 50
export const LOG_PATTERN_SAMPLES = 8
export const LOG_PATTERN_CHARS = 160
/** Masks shorten a line, so more of it is read than is kept. */
export const LOG_PATTERN_READ_CHARS = 1_000

/** Open issues first, then the newest: an error that is still being logged is among them. */
export const KNOWN_ISSUE_LIMIT = 1_000
/** What a handler puts before the error it caught: `Uncaught (in promise)`, `[error] unhandled`. */
export const HANDLER_WORDS =
  /^\s*(?:\[?(?:error|fatal)\]?[:\s]+)?(?:(?:unhandled|uncaught)(?:[\s_-]*(?:promise|exception|rejection|error|\(in promise\)))*[:\s]+)?/i
export const ERROR_TYPE = /^[\w$.]*(?:Error|Exception|Fault|Failure|Rejection|Timeout)\w*: /
// `[^\S\n]`, not `\s`: a run over several lines is tried again from each blank one.
export const STACK_START = /\n[^\S\n]*at\s/

const HEX = '(?=[a-f]*\\d)(?=\\d*[a-f])[0-9a-f]{7,}'
const QUOTED: [RegExp, string] = [/(?<!\w)(?:"[^"]*"|'[^']*')(?!\w)/g, '<str>']
/** What varies between two lines of one kind, in the order it is masked. `_` ends a word here. */
export const LOG_MASKS: [RegExp, string][] = [
  [/\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:[.,]\d+)?)?(?:Z|[+-]\d\d:?\d\d)?/g, '<time>'],
  [/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi, '<uuid>'],
  [/(?<![\w.+-])[\w.+-]+@[\w-]+\.[\w.]+/g, '<email>'],
  // An apostrophe inside a word opens nothing: "can't reach the user's bank".
  QUOTED,
  [new RegExp(`(?<![0-9a-z])(?:0x[0-9a-f]+|${HEX})(?![0-9a-z])`, 'gi'), '<hex>'],
  // `cus_NffrFeUfNV2Hib`: the prefix says what kind of thing it is, so it stays.
  [
    /(?<![0-9a-z])([a-z]{2,12}_(?:live_|test_)?)(?=[0-9A-Za-z]*\d)(?=[0-9a-z]*[A-Z]|[A-Za-z]*\d[A-Za-z]*\d)[0-9A-Za-z]{8,}(?![0-9A-Za-z])/g,
    '$1<id>',
  ],
  // ULIDs, nano ids and tokens switch between letters and digits; long names rarely do.
  [/(?<![\w-])(?=(?:[\w-]*?[A-Za-z]\d){3})[\w-]{16,}(?![\w-])/g, '<id>'],
  [/(?<![0-9A-Za-z])\d+(?:\.\d+)?/g, '<n>'],
]

/** Two errors about two different names are two errors, though their lines read as one pattern. */
export const TELLING_MASKS = LOG_MASKS.filter((mask) => mask !== QUOTED)
