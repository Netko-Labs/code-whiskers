import { MAX_VALUE_DEPTH } from '../../../shared/jsonb'
import { withoutCards } from './cards'
import { HIDDEN, MAX_KEYS, MAX_VALUE_CHARS } from './constants'
import { cut, record } from './loose'
import type { Loose } from './types'

/**
 * Names whose value opens something. Sentry's own servers mask these; here the payload is stored as
 * sent, so the mask is on the way out: a reader needs to know one was there, never what it was.
 */
const CREDENTIAL =
  /authorization|cookie|passw(?:or)?d|passphrase|secret|token|api[-_]?key|private[-_]?key|credential/i
/** Hidden as a number too, unlike a credential's name: `input_tokens` counts something. */
const PAYMENT = /card[-_]?num|cvv|cvc|security[-_]?code/i

/** The same names inside a text. Both ends are bounded: a long word must not be read once a letter. */
const NAME = String.raw`(?<![\w-])[\w-]{0,64}(?:passw|secret|token|api[-_]?key|signature|card(?:[-_[]|%5B)?num|cvv|cvc)[\w-]{0,64}`
const CREDENTIAL_TEXTS = [
  // An address or a form, `user[password]=…` included.
  String.raw`(${NAME}(?:\]|%5D)?=)[^&#\s]+`,
  // A part of a multipart form.
  String.raw`(\bname="(?:[\w-]{1,64}\[)?${NAME}\]?"\s+)[^\r\n]+`,
  // JSON the SDK cut short, so it cannot be read.
  String.raw`("${NAME}"\s*:\s*)(?:"(?:[^"\\]|\\.)*"?|\d+)`,
  // `postgres://user:password@host`
  String.raw`(:\/\/[^\s/:@]{0,64}:)[^\s/@]+(?=@)`,
].map((pattern) => new RegExp(pattern, 'gi'))

export const withoutCredentials = (text: string) =>
  withoutCards(
    CREDENTIAL_TEXTS.reduce((shown, pattern) => shown.replace(pattern, `$1${HIDDEN}`), text),
  )

/** An SDK sends a body as the text it was. When that is JSON, its names say what to hide. */
function fieldsOf(text: string): unknown {
  if (!/^\s*[[{]/.test(text)) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function maskedText(text: string, isCredential: boolean, level: number): unknown {
  if (isCredential) return text && HIDDEN
  const fields = fieldsOf(text)
  return fields === undefined ? withoutCredentials(text) : masked(fields, false, level)
}

function masked(value: unknown, isCredential: boolean, level = 0, group = ''): unknown {
  if (level > MAX_VALUE_DEPTH) return '…'
  const inside = (entry: unknown, isNamed = false, name = '') =>
    masked(entry, isCredential || isNamed, level + 1, name)
  if (typeof value === 'string') return maskedText(value, isCredential, level)
  if (typeof value === 'number') return withoutCards(`${value}`) === HIDDEN ? HIDDEN : value
  if (Array.isArray(value)) return value.map((entry) => inside(entry))
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([name, entry]) => [
      name,
      // `card: { number }` names in two steps what `card_number` names in one.
      PAYMENT.test(`${group}_${name}`) && entry
        ? HIDDEN
        : inside(entry, CREDENTIAL.test(name), name),
    ]),
  )
}

function bounded(value: unknown): unknown {
  const text = typeof value === 'string' ? value : (JSON.stringify(value) ?? '')
  return text.length > MAX_VALUE_CHARS ? cut(text) : value
}

/** As the SDK sent it, minus credentials and whatever a page cannot hold; null when it is empty. */
export function readable(value: unknown): Loose | null {
  const entries = Object.entries(masked(record(value), false) as Loose)
  if (entries.length === 0) return null
  const kept = entries.slice(0, MAX_KEYS).map(([name, entry]) => [name, bounded(entry)] as const)
  const left = entries.length - kept.length
  return Object.fromEntries(left > 0 ? [...kept, ['…', `${left} more values`]] : kept)
}
