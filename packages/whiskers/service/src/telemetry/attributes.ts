import {
  ENVIRONMENT_ATTRIBUTE,
  OWNER_ATTRIBUTE,
  VERSION_ATTRIBUTE,
} from '@code-whiskers/whiskers-domain'
import { MAX_VALUE_DEPTH } from '../shared/jsonb'
import {
  MAX_ATTRIBUTES_CHARS,
  MAX_IDENTITY_CHARS,
  RESOURCE_ATTRIBUTES,
  UNKNOWN_SERVICE,
} from './constants'
import type { Identity, OtlpAttribute, OtlpValue, Room } from './types'

/** OTLP writes 64-bit integers as text; an id past 2^53 would come out of a number changed. */
function intOf(value: string | number): number | string {
  const number = Number(value)
  return Number.isSafeInteger(number) ? number : String(value)
}

export function anyValue(value: OtlpValue | undefined, depth = 0): unknown {
  if (!value) return null
  if (depth > MAX_VALUE_DEPTH) return '…'
  if (value.stringValue !== undefined) return value.stringValue
  if (value.intValue !== undefined) return intOf(value.intValue)
  if (value.doubleValue !== undefined) return value.doubleValue
  if (value.boolValue !== undefined) return value.boolValue
  if (value.arrayValue) {
    return (value.arrayValue.values ?? []).map((entry) => anyValue(entry, depth + 1))
  }
  if (value.kvlistValue) return attributesOf(value.kvlistValue.values, depth + 1)
  return null
}

export function attributesOf(
  attributes: OtlpAttribute[] | undefined,
  depth = 0,
): Record<string, unknown> {
  return Object.fromEntries((attributes ?? []).map((a) => [a.key, anyValue(a.value, depth)]))
}

/** Cut to size, which may halve an emoji; SQL could not open a row's attributes with that. */
export function cutText(text: string, limit: number): string {
  return text.length > limit ? `${text.slice(0, limit).toWellFormed()}…` : text
}

/**
 * What fits a row, in the order it was sent: the value that goes past its end is cut there. Several
 * sets of attributes on one row share its `room`.
 */
export function fitted(
  attributes: Record<string, unknown>,
  room: Room = { left: MAX_ATTRIBUTES_CHARS },
): Record<string, unknown> {
  const kept: [string, unknown][] = []
  for (const [key, value] of Object.entries(attributes)) {
    room.left -= key.length
    if (room.left <= 0) break
    const text = typeof value === 'string' ? value : JSON.stringify(value)
    kept.push([key, text.length > room.left ? cutText(text, room.left) : value])
    room.left -= text.length
  }
  return Object.fromEntries(kept)
}

/** One word or name to group by; the ellipsis of a cut one would be part of it. */
export function identityText(value: unknown): string | null {
  if (typeof value === 'object') return null
  const text = String(value ?? '').trim()
  return text.slice(0, MAX_IDENTITY_CHARS).toWellFormed() || null
}

/** Version, environment and owner travel once on the resource; every row keeps a copy. */
export function identityOf(attributes: OtlpAttribute[] | undefined): Record<string, string> {
  const sent = attributesOf(attributes)
  const identity: Record<string, string> = {}
  for (const [stored, names] of Object.entries(RESOURCE_ATTRIBUTES)) {
    const value = names.map((name) => identityText(sent[name])).find(Boolean)
    if (value) identity[stored] = value
  }
  return identity
}

/** The console filters and groups by these, so they get a column besides their attribute. */
export function identityColumns(attributes: Record<string, unknown>): Identity {
  return {
    environment: identityText(attributes[ENVIRONMENT_ATTRIBUTE]),
    version: identityText(attributes[VERSION_ATTRIBUTE]),
    owner: identityText(attributes[OWNER_ATTRIBUTE]),
  }
}

export function serviceOf(attributes: OtlpAttribute[] | undefined): string {
  const name = attributes?.find((a) => a.key === 'service.name')
  return identityText(anyValue(name?.value)) ?? UNKNOWN_SERVICE
}
