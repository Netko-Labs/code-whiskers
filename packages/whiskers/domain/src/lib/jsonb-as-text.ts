import { sql } from 'drizzle-orm'
import { customType } from 'drizzle-orm/pg-core'

function parsed(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

/**
 * `jsonb` for what every event, log line and span writes. Bun 1.4 keeps the memory of each jsonb
 * parameter for good, several times the document's size. Sent as text it keeps nothing, and what is
 * stored is the same: the document as a JSON string.
 */
export const jsonbAsText = customType<{ data: unknown }>({
  dataType: () => 'jsonb',
  toDriver: (value) => sql`to_jsonb(${JSON.stringify(value)}::text)`,
  fromDriver: parsed,
})
