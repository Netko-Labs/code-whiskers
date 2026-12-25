import type { SentFrame } from './types'

/**
 * What a language brings along and what an app only installed, by where it lies: a browser's SDK
 * marks its engine as the app's, PHP's what is installed, and Python's says nothing of its library.
 */
const LIBRARY_PATHS = [
  /^(?:<anonymous>|\[native code\]|native)$/,
  /node_modules/,
  /[\\/]lib[\\/]python\d[\d.]*[\\/](?!(?:site|dist)-packages)/,
  /[\\/](?:rustc[\\/][\da-f]{40}|rustlib[\\/]src[\\/]rust)[\\/]library[\\/]/,
]
/** Where PHP and Go install to. In another language it is a part of the app that is named like that. */
const VENDORED = /(?:^|[\\/])vendor[\\/]/
const VENDORING_FILE = /\.(?:php|go)$/
/** Ruby and PHP give `Hash#fetch` or `json_decode` the file and the line of its caller. */
const CALLED_IN_PLACE = /\.(?:rb|rake|ru|erb|php|phtml|inc|module)$/
/** The JVM names a class, and a file without its folder. */
const JVM_LIBRARY =
  /^(?:javax?|jdk|sun|com\.sun|kotlinx?|androidx?|com\.android|dalvik)\..*\.(?:java|kt)$/
/** Rust's SDK calls itself the app's, and the first step of a panic. */
const RUST_PANIC = /^(?:<?sentry_\w+::|__rustc\[)/
/** Ruby's SDK knows `app`, `lib` and a few folders more as the app's, Elixir's none until it is told. */
const UNKNOWN_TO_SDK = /^(?!.*[\\/](?:gems|lib[\\/]ruby)[\\/]).*\.(?:rb|rake|ru|erb|exs?)$/
const GO_PACKAGES = [
  'archive|bufio|bytes|cmp|compress|container|context|crypto|database|debug|embed|encoding|errors',
  'expvar|flag|fmt|go|hash|html|image|index|internal|io|iter|log|maps|math|mime|net|os|path|plugin',
  'reflect|regexp|runtime|simd|slices|sort|strconv|strings|structs|sync|syscall|testing|text|time',
  'unicode|unique|unsafe|uuid|weak',
].join('|')
/** Nor does Go's, once `-trimpath` left `shop/main.go` of a path, and `net/http/server.go` of its own. */
const TRIMMED_GO = new RegExp(String.raw`^(?![\\/]|[A-Za-z]:|(?:${GO_PACKAGES})/).+\.go$`)
/** What Go and Rust downloaded. An app that `go install` or `cargo install` built lies there as well. */
const DOWNLOADED =
  /@v\d+\.\d+\.\d|[\\/](?:registry[\\/]src|git[\\/]checkouts)[\\/][\w.-]+-[\da-f]{16}[\\/]/

const textOf = (value: unknown) => (typeof value === 'string' ? value : '')
const pathOf = (frame: SentFrame) => textOf(frame.abs_path) || textOf(frame.filename)

const isLibraryPath = (path: string) =>
  LIBRARY_PATHS.some((library) => library.test(path)) ||
  (VENDORED.test(path) && VENDORING_FILE.test(path))

const isLibrary = ({ filename, abs_path: path, module, function: name }: SentFrame) =>
  isLibraryPath(textOf(filename)) ||
  isLibraryPath(textOf(path)) ||
  RUST_PANIC.test(textOf(name)) ||
  JVM_LIBRARY.test(`${textOf(module)}/${textOf(filename)}`)

const isBuiltIn = (frame: SentFrame, caller: SentFrame | undefined) =>
  CALLED_IN_PLACE.test(textOf(frame.filename)) &&
  typeof frame.lineno === 'number' &&
  frame.lineno === caller?.lineno &&
  frame.filename === caller.filename &&
  frame.function !== caller.function

/** An SDK that marks the app's says nothing of the others, so silence only counts where it marks none. */
function appFramesOf<T extends SentFrame>(frames: T[]): T[] {
  const marked = frames.filter((frame) => frame.in_app === true)
  if (marked.length > 0) return marked
  const unmarked = frames.filter((frame) => typeof frame.in_app !== 'boolean')
  if (unmarked.length > 0) return unmarked
  return frames.filter(
    (frame) => UNKNOWN_TO_SDK.test(pathOf(frame)) || TRIMMED_GO.test(pathOf(frame)),
  )
}

/**
 * The frames that are our own code, to a key as to a reader; they come and stay oldest first. Where
 * some name their file, one without is a package that came built, which .NET's SDK calls the app's.
 */
export function ownFramesOf<T extends SentFrame>(frames: T[]): T[] {
  const own = appFramesOf(
    frames.filter((frame, index) => !isLibrary(frame) && !isBuiltIn(frame, frames[index - 1])),
  )
  const written = own.filter((frame) => pathOf(frame) && !DOWNLOADED.test(pathOf(frame)))
  return written.length > 0 ? written : own
}
