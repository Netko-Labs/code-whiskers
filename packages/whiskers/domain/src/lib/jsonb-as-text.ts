import { sql } from 'drizzle-orm'
import { customType } from 'drizzle-orm/pg-core'
import type { AnsweredFinding } from '../entities'

function parsed(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

const asText = (value: unknown) => sql`to_jsonb(${JSON.stringify(value)}::text)`

/**
 * `jsonb` for what every event, log line and span writes. Bun 1.4 keeps the memory of each jsonb
 * parameter for good, several times the document's size. Sent as text it keeps nothing, and what is
 * stored is the same: the document as a JSON string.
 */
export const jsonbAsText = customType<{ data: unknown }>({
  dataType: () => 'jsonb',
  toDriver: asText,
  fromDriver: parsed,
})

/** The same for findings kept outside their table: read back, their times are dates again. */
export const answeredFindings = customType<{ data: AnsweredFinding[] }>({
  dataType: () => 'jsonb',
  toDriver: asText,
  fromDriver: (value) =>
    (parsed(value) as AnsweredFinding[]).map((finding) => ({
      ...finding,
      createdAt: new Date(finding.createdAt),
      answer: { ...finding.answer, at: new Date(finding.answer.at) },
    })),
})
