import {
  type SentryFrame,
  SentryStacktraceSchema,
  SentryThreadsSchema,
} from '@code-whiskers/whiskers-domain'
import { ownFramesOf } from './own-frames'

const HASH = '<hash>'
/** No bundle's name is longer, and the patterns below read a text once for each of its separators. */
const MAX_SCRIPT_NAME = 1_000
/** React Native calls its bundle `main.jsbundle` or `index.android.bundle` in every build. */
const SCRIPT = /\.(?:[cm]?js|(?:js)?bundle)(?:[?#].*)?$/
const MINIFIED = /[.-]min\.[cm]?js/
/** Sentry's own SDK reads no source past this column: nobody wrote a line that long. */
const MAX_SOURCE_COLUMN = 1_000
/**
 * `index-BkX3f9aQ.js`, `main.8f3a2b1c.chunk.js`: bundlers name a file after its content. Eight
 * characters of mixed case count unless they read as words, like `order-UserCard.js`.
 */
const BUILD_HASH =
  /([-._/:])(?:(?=\d*[a-f])(?=[a-f]*\d)[\da-f]{8,}|(?<=[-.])(?=[\w-]*[A-Z])(?![A-Z]?[a-z]+(?:[A-Z][a-z]+)*(?:\.|$))[\w-]{8})(?=\.|$)/

/** PHP writes the line into the name of a closure: `{closure:Shop\Cart::total():19}`. */
const CLOSURE_LINE = /:\d+(?=\})/g
/** Deployer, Envoyer and Capistrano give every release a folder, by its number or its time. */
const RELEASE_FOLDER = /([\\/]releases[\\/])[\d.-]+(?=[\\/])/g

const framesOf = (stacktrace: unknown): SentryFrame[] =>
  SentryStacktraceSchema.safeParse(stacktrace).data?.frames ?? []

export const hasFrames = (stacktrace: unknown): boolean => framesOf(stacktrace).length > 0

/** Where in our own code it was thrown. */
export const culpritFrameOf = (stacktrace: unknown): SentryFrame | undefined =>
  ownFramesOf(framesOf(stacktrace)).at(-1)

/** The stack of a message, or of an error on iOS: on the thread that reported it, or on the event. */
export function stackBesideOf(event: Record<string, unknown>): unknown {
  const threads = SentryThreadsSchema.parse(event.threads)
  const reporting = threads.find(({ crashed, current }) => crashed || current) ?? threads.at(0)
  return reporting?.stacktrace ?? event.stacktrace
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
 * too: a minifier hands those out afresh each time. Of a source file only PHP says where the
 * release lies and on which line a closure begins.
 */
export function stableCulpritOf(frame: SentryFrame | undefined): string | undefined {
  const file = frame && fileOf(frame)
  const address = frame?.filename ?? frame?.abs_path ?? ''
  if (!file || Math.max(file.length, address.length) > MAX_SCRIPT_NAME) return culpritOf(frame)
  if (!SCRIPT.test(address)) {
    return culpritOf(frame)?.replace(CLOSURE_LINE, '').replace(RELEASE_FOLDER, '$1<release>')
  }
  const name = file.replace(/[?#].*$/, '').replace(BUILD_HASH, `$1${HASH}`)
  const isMinified =
    name.includes(HASH) || MINIFIED.test(name) || (frame?.colno ?? 0) > MAX_SOURCE_COLUMN
  return `${name}:${isMinified ? '' : (frame?.function ?? '')}`
}
