import { type AnyColumn, type SQL, sql } from 'drizzle-orm'
import { MAX_VALUE_DEPTH, UNSTORABLE_ESCAPE } from './constants'

/**
 * NUL, and half of a surrogate pair: a string scalar holds their escapes, jsonb refuses them. An
 * even number of backslashes before the `u` is no escape but text that spells one out.
 */
const UNREADABLE_ESCAPE = sql.raw(String.raw`'(^|[^\\])(\\\\)*\\u(0000|d[89a-f])'`)

/**
 * bun-sql writes jsonb as a JSON string scalar, on which `->` and `->>` are always null; rows
 * written by other clients are objects. Every read inside SQL goes through this. A scalar that
 * cannot be opened reads as null, because an error there would fail the query for every row.
 */
export function unwrappedJsonb(column: AnyColumn | SQL): SQL {
  const text = sql`(${column} #>> '{}')`
  return sql`(case
    when jsonb_typeof(${column}) <> 'string' then ${column}
    when strpos(${text}, '\\u') > 0 and ${text} ~ ${UNREADABLE_ESCAPE} then null
    else ${text}::jsonb end)`
}

const decoder = new TextDecoder()

/** Brackets inside its texts count too: being wrong costs a walk through the value, nothing else. */
function isNestedPast(text: string, maxDepth: number): boolean {
  let depth = 0
  for (let i = 0; i < text.length && depth <= maxDepth; i += 1) {
    if (text[i] === '{' || text[i] === '[') depth += 1
    else if (text[i] === '}' || text[i] === ']') depth -= 1
  }
  return depth > maxDepth
}

const storableText = (text: string) => text.replaceAll('\0', '').toWellFormed()

function storable(value: unknown, maxDepth: number, depth = 0): unknown {
  if (typeof value === 'string') return storableText(value)
  if (value === null || typeof value !== 'object') return value
  if (depth > maxDepth) return '…'
  const inside = (entry: unknown) => storable(entry, maxDepth, depth + 1)
  if (Array.isArray(value)) return value.map(inside)
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [storableText(key), inside(entry)]),
  )
}

/**
 * JSON from outside, as the database takes it and can read it back: clean text, in names as in
 * values, and nothing nested past `maxDepth`. Undefined when it is not JSON.
 */
export function parseStorable(bytes: Uint8Array, maxDepth = MAX_VALUE_DEPTH): unknown {
  try {
    const text = decoder.decode(bytes)
    const value: unknown = JSON.parse(text)
    const isStorable = !UNSTORABLE_ESCAPE.test(text) && !isNestedPast(text, maxDepth)
    return isStorable ? value : storable(value, maxDepth)
  } catch {
    return undefined
  }
}
