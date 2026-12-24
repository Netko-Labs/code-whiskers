import { MAX_VALUE_CHARS } from './constants'
import type { Loose } from './types'

export function obj(value: unknown): Loose {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {}
}

/** Sentry sends most lists bare or as `{ values: [...] }`. */
export function list(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  const { values } = obj(value)
  return Array.isArray(values) ? values : []
}

/** Enough to read; the rest stays in the database. */
export function cut(text: string, max = MAX_VALUE_CHARS): string {
  return text.length <= max ? text : `${text.slice(0, max)}… (${text.length - max} more characters)`
}

export function str(value: unknown, max?: number): string | null {
  if (typeof value === 'string') return cut(value, max) || null
  return typeof value === 'number' ? String(value) : null
}

export function lines(value: unknown): string[] {
  return Array.isArray(value) ? value.map((line) => str(line) ?? '') : []
}

/** Tags, headers and query strings also come as `[name, value]` pairs. */
export function record(value: unknown): Loose {
  if (!Array.isArray(value)) return obj(value)
  return Object.fromEntries(
    value
      .filter((pair): pair is [unknown, unknown] => Array.isArray(pair) && pair.length === 2)
      .map(([name, entry]) => [String(name), entry]),
  )
}

/** Seconds since the epoch, or an ISO string, by SDK. */
export function instant(value: unknown): string | null {
  const isEpoch = typeof value === 'number' || (typeof value === 'string' && /^[\d.]+$/.test(value))
  if (!isEpoch && typeof value !== 'string') return null
  const date = new Date(isEpoch ? Number(value) * 1000 : (value as string))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
