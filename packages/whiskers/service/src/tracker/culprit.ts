import { type SentryFrame, SentryStacktraceSchema } from '@code-whiskers/whiskers-domain'

const HASH = '<hash>'
/** No bundle's name is longer, and the patterns below read a text once for each of its separators. */
const MAX_SCRIPT_NAME = 1_000
const SCRIPT = /\.[cm]?js(?:[?#].*)?$/
const MINIFIED = /[.-]min\.[cm]?js/
/** Sentry's own SDK reads no source past this column: nobody wrote a line that long. */
const MAX_SOURCE_COLUMN = 1_000
/**
 * `index-BkX3f9aQ.js`, `main.8f3a2b1c.chunk.js`: bundlers name a file after its content. Eight
 * characters of mixed case count unless they read as words, like `order-UserCard.js`.
 */
const BUILD_HASH =
  /([-._/:])(?:(?=\d*[a-f])(?=[a-f]*\d)[\da-f]{8,}|(?<=[-.])(?=[\w-]*[A-Z])(?![A-Z]?[a-z]+(?:[A-Z][a-z]+)*(?:\.|$))[\w-]{8})(?=\.|$)/

function isInApp(frame: SentryFrame): boolean {
  return frame.in_app !== false && !(frame.filename ?? '').includes('node_modules')
}

/** Where in our own code it was thrown; frames come oldest first. */
export function culpritFrameOf(stacktrace: unknown): SentryFrame | undefined {
  const parsed = SentryStacktraceSchema.safeParse(stacktrace)
  return parsed.success ? parsed.data.frames?.findLast(isInApp) : undefined
}

// `module` is root-relative in server SDKs, so it survives a different checkout path.
const fileOf = (frame: SentryFrame) => frame.module ?? frame.filename ?? frame.abs_path

export function culpritOf(frame: SentryFrame | undefined): string | undefined {
  const file = frame && fileOf(frame)
  if (!file && !frame?.function) return undefined
  return `${file ?? ''}:${frame?.function ?? ''}`
}

/**
 * The culprit as it reads in every build. A bundle loses its content hash, and its function names
 * too: a minifier hands those out afresh each time. Source files are returned untouched.
 */
export function stableCulpritOf(frame: SentryFrame | undefined): string | undefined {
  const file = frame && fileOf(frame)
  const address = frame?.filename ?? frame?.abs_path ?? ''
  if (!file || Math.max(file.length, address.length) > MAX_SCRIPT_NAME) return culpritOf(frame)
  if (!SCRIPT.test(address)) return culpritOf(frame)
  const name = file.replace(/[?#].*$/, '').replace(BUILD_HASH, `$1${HASH}`)
  const isMinified =
    name.includes(HASH) || MINIFIED.test(name) || (frame?.colno ?? 0) > MAX_SOURCE_COLUMN
  return `${name}:${isMinified ? '' : (frame?.function ?? '')}`
}
