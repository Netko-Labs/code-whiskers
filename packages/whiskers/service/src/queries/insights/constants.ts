export const HOTSPOT_WINDOW_MS = 90 * 24 * 60 * 60 * 1000
export const HOTSPOT_DIRECTORY_DEPTH = 3
export const CODEOWNERS_PATHS = ['.github/CODEOWNERS', 'CODEOWNERS', 'docs/CODEOWNERS']
export const CODEOWNERS_KEPT_MS = 60 * 60_000
/** How long a GitHub that did not say who owns what is left alone. */
export const CODEOWNERS_RETRY_MS = 5 * 60_000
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

const HEX = '(?=[a-f]*\\d)(?=\\d*[a-f])[0-9a-f]{7,}'
/** What varies between two lines of one kind, in the order it is masked. `_` ends a word here. */
export const LOG_MASKS: [RegExp, string][] = [
  [/\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:[.,]\d+)?)?(?:Z|[+-]\d\d:?\d\d)?/g, '<time>'],
  [/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi, '<uuid>'],
  [/(?<![\w.+-])[\w.+-]+@[\w-]+\.[\w.]+/g, '<email>'],
  // An apostrophe inside a word opens nothing: "can't reach the user's bank".
  [/(?<!\w)(?:"[^"]*"|'[^']*')(?!\w)/g, '<str>'],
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
