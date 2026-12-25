import { withoutCards } from './cards'
import { HIDDEN } from './constants'

/** Both ends are bounded: a long word must not be read once a letter. */
const nameWith = (names: string) => String.raw`(?<![\w-])[\w-]{0,64}(?:${names})[\w-]{0,64}`
/** `token` only as the end of a word: "Unexpected token: '}'" is what a parser says. */
const BARE = String.raw`authorization|cookie|passw|passphrase|secret|api[-_]?key|private[-_]?key|credential|[\w-]token`
const NAME = nameWith(`${BARE}|token|signature|card(?:[-_[]|%5B)?num|cvv|cvc`)
const QUOTED = String.raw`"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?`

const CREDENTIAL_TEXTS = [
  // An address or a form, `user[password]=…` included.
  String.raw`(${NAME}(?:\]|%5D)?=)[^&#\s]+`,
  // A part of a multipart form.
  String.raw`(\bname="(?:[\w-]{1,64}\[)?${NAME}\]?"\s+)[^\r\n]+`,
  // JSON the SDK cut short, so it cannot be read, or an object as Python prints it.
  String.raw`(["']${NAME}["']\s*:\s*)(?:${QUOTED}|\d+)`,
  // An object as Node and Prisma print it.
  String.raw`(${nameWith(BARE)}\s*:\s*)(?:${QUOTED})`,
  // `postgres://user:password@host`
  String.raw`(:\/\/[^\s/:@]{0,64}:)[^\s/@]+(?=@)`,
  // A token has a digit or is long, which "Bearer authentication" is not.
  String.raw`(\bbearer(?:\s+|\+|%20))(?=[\w.~+/-]*\d|[\w.~+/-]{20})[\w.~+/=-]+`,
  // A JWT, whatever it is called.
  String.raw`((?<![\w-]))eyJ[\w-]+\.(?:eyJ[\w-]*|e30)\.[\w-]*`,
  // A private key, also one cut before its end.
  String.raw`(-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----)[\s\S]+?(?=-----END |$)`,
].map((pattern) => new RegExp(pattern, 'gi'))

export const withoutCredentials = (text: string) =>
  withoutCards(
    CREDENTIAL_TEXTS.reduce((shown, pattern) => shown.replace(pattern, `$1${HIDDEN}`), text),
  )
