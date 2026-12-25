/** Ordinary words too: inside `src`, where no tool writes its output, such a folder holds code. */
export const OUTPUT_FOLDER = /^(?:(?!src\/)[^/]+\/)*(?:build|out|target|coverage)\//

/**
 * Files a reviewer has nothing useful to say about: machine-written, vendored,
 * binary, or mechanically translated. Reviewing them burns tokens and buries
 * the findings that matter.
 *
 * Deliberately NOT here: migrations (`drizzle/*.sql`) and CI workflows. Both are
 * generated or boilerplate-ish, and both are exactly where a destructive change
 * hides.
 */
export const SKIP_PATTERNS: readonly RegExp[] = [
  // Dependency manifests resolved by a tool
  /\.lock$/,
  /^bun\.lock/,
  /-lock\.(json|yaml)$/,
  /(^|\/)npm-shrinkwrap\.json$/,
  /(^|\/)go\.sum$/,
  // Build products and bundles
  /\.min\.(js|css)$/,
  /\.map$/,
  /(^|\/)(dist|\.output|\.next|\.nuxt|\.turbo)\//,
  OUTPUT_FOLDER,
  // Generated source
  /\.gen\.(ts|tsx|js|jsx)$/,
  /\.generated\./,
  /\.pb\.go$/,
  /_pb2\.pyi?$/,
  /_pb\.(d\.ts|ts|js)$/,
  /\.g\.dart$/,
  /(^|\/)(generated|__generated__|__snapshots__)\//,
  /\.snap$/,
  /(^|\/)meta\/(\d+_snapshot|_journal)\.json$/,
  /(^|\/)worker-configuration\.d\.ts$/,
  // Vendored trees
  /(^|\/)(node_modules|vendor|third_party|\.venv)\//,
  // Binary and media
  /\.(svg|png|jpe?g|gif|ico|webp|avif|woff2?|ttf|otf|eot)$/,
  /\.(pdf|zip|gz|tar|wasm|mp4|mov|mp3|wav)$/,
  // Bulk data and translations
  /\.(csv|tsv|jsonl|ndjson|geojson|parquet|sqlite|db)$/,
  /\.(po|mo|xliff|strings)$/,
  // Generator templates render into an app CI builds and typechecks; as text they mislead
  /\.(hbs|handlebars)$/,
  /(^|\/)turbo\/generators\/templates\//,
  // Release plumbing
  /(^|\/)CHANGELOG\.md$/,
  /(^|\/)LICENSE(\.[a-z]+)?$/i,
]

/**
 * Smaller than it looks like it should be, on purpose: per-chunk latency tracks
 * prompt size, and a chunk that answers well inside the timeout never reaches
 * the retry path at all. More chunks is cheap — they run concurrently.
 */
export const MAX_CHUNK_CHARS = 14_000

/** Parts of one file a review pays for, so a generated file cannot fan out into dozens of calls. */
export const MAX_SECTIONS_PER_FILE = 8

export const PART_NOTE = "[One part of this file's changes; the others are not shown here.]"
export const CUT_MARK = ' [line cut here]'

/** Room for the numbers of a rebuilt `@@ -a,b +c,d @@`. */
export const HUNK_RANGE_CHARS = 48

/** Below this a timeout is not about size, so one file's chunk is retried rather than halved. */
export const MIN_SPLIT_CHARS = 4_000

/** What a question or a fix for a whole pull request may show of it. */
export const MAX_SHOWN_CHARS = 60_000
/** Less than this of a file is no use to anybody. */
export const MIN_PART_CHARS = 1_500
/** Shorter words are in every path and every sentence, and so are the common ones. */
export const MIN_TOPIC_CHARS = 4
export const MAX_TOPICS = 40
export const COMMON_WORDS: ReadonlySet<string> = new Set(
  `about after anything because been before both change changed changes code could does doing done
  each else even every everything file files find from have here into just like look make mean more
  most much need only other over please pull really request same should some something still such
  sure tell than that their them then there these they thing things think this those until very want
  were what when where whether which while will with work works would your`.split(/\s+/),
)
/** Whom a comment is for; a package like `@org/ui` is not. */
export const MENTION = /^@[\w-]+$/
/** More than any number of topics. */
export const NAMED = 1_000
export const MAX_NAMES_IN_LINE = 3
export const MAX_LEFT_OUT_NAMES = 50
