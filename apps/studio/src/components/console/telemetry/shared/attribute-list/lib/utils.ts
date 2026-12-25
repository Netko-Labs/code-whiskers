import type { AttributeEntry } from './types'

const LONG_VALUE = 120
/** What the worker puts in the place of a credential. */
const HIDDEN = '[hidden]'

/** A dotted name in pieces, so that a narrow margin breaks it between words. */
export function nameParts(key: string): string[] {
  return key.split(/(?<=[._/-])/)
}

/** Sorted by name, with structured values as compact JSON. */
export function attributeEntries(attributes: Record<string, unknown>): AttributeEntry[] {
  return Object.entries(attributes)
    .map(([key, raw]) => {
      const value = typeof raw === 'string' ? raw : (JSON.stringify(raw) ?? '')
      const isLong = value.length > LONG_VALUE || value.includes('\n')
      const isAsStored = typeof raw !== 'object' && !value.includes(HIDDEN)
      return { key, value, isLong, isPickable: !isLong && value !== '' && isAsStored }
    })
    .sort((a, b) => a.key.localeCompare(b.key))
}
