import {
  CREDENTIAL_NAME,
  HIDDEN,
  PAYMENT_NAME,
  withoutCards,
  withoutCredentials,
} from '../../../shared/credentials'
import { MAX_VALUE_DEPTH } from '../../../shared/jsonb'
import { MAX_KEYS, MAX_VALUE_CHARS, WHOLE } from './constants'
import { cut, record, str } from './loose'
import type { Loose } from './types'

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
      PAYMENT_NAME.test(`${group}_${name}`) && entry
        ? HIDDEN
        : inside(entry, CREDENTIAL_NAME.test(name), name),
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

/**
 * A text on its own, minus the same and the colors of a terminal, which a page shows as `[31m`. Cut
 * last: half a credential no longer looks like one.
 */
export function readableText(value: unknown, max?: number): string | null {
  const text = str(value, WHOLE)
  return text && cut(withoutCredentials(Bun.stripANSI(text)), max)
}

function tagText(name: string, value: unknown): string {
  const isCredential = typeof value === 'string' && CREDENTIAL_NAME.test(name)
  if (value && (isCredential || PAYMENT_NAME.test(name))) return HIDDEN
  return withoutCredentials(String(value))
}

/** Always texts, also where one reads like JSON. */
export const readableTags = (tags: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries(record(tags)).map(([name, tag]) => [name, tagText(name, tag)]))
