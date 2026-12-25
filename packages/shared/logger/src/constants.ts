export const RESET = '\x1b[0m'
export const DIM = '\x1b[2m'
export const BRIGHT = '\x1b[1m'
export const RED = '\x1b[31m'
export const GREEN = '\x1b[32m'
export const YELLOW = '\x1b[33m'
const BLUE = '\x1b[34m'
const MAGENTA = '\x1b[35m'
export const CYAN = '\x1b[36m'
export const GRAY = '\x1b[90m'
export const BRIGHT_MAGENTA = '\x1b[95m'
const WHITE_ON_RED = '\x1b[41m\x1b[37m'

// Kawaii level prefixes with Japanese flair and attitude ψ(｀∇´)ψ
export const KAWAII_PREFIXES: Record<string, string> = {
  fatal: '(;-;) ヤバイ!!', // Yabai!! (This is BAD!)
  error: '(>_<) ダメ!', // Dame! (No good, baka!)
  warn: '(・_・;) チョット...', // Chotto... (Hold up...)
  info: '(◕‿◕) ヨシ!', // Yoshi! (Nice!)
  debug: '(._.) ナルホド~', // Naruhodo~ (I see, I see~)
  trace: '(*^ω^) ミッケ!', // Mikke! (Found ya!)
}
export const PLAIN_PREFIX = '(・・)'

export const LEVEL_COLORS: Record<string, string> = {
  fatal: WHITE_ON_RED,
  error: RED,
  warn: YELLOW,
  info: CYAN,
  debug: MAGENTA,
  trace: GRAY,
}

export const METHOD_COLORS: Record<string, string> = {
  GET: GREEN,
  POST: BLUE,
  PUT: YELLOW,
  PATCH: YELLOW,
  DELETE: RED,
  HEAD: GRAY,
  OPTIONS: GRAY,
}

/** pino's number for `error`; only `fatal` is above it. */
export const ERROR_LEVEL = 50

/** What every line has, and `stack`, which takes lines of its own. The rest follows the message. */
export const STANDARD_KEYS: readonly string[] = [
  'level',
  'time',
  'pid',
  'hostname',
  'msg',
  'name',
  'namespace',
  'stack',
]
