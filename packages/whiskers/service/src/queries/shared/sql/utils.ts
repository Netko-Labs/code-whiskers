import { type AnyColumn, type SQL, sql } from 'drizzle-orm'
import { BLANKS } from './constants'

/** Raw SQL returns Date objects; stringifying one drops its milliseconds. */
export function asDate(value: unknown): Date {
  return value instanceof Date ? value : new Date(String(value))
}

export function textOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value)
}

export function numberOrNull(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value)
}

/** `%` and `_` are ILIKE wildcards; a search for them means the characters. */
export function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`
}

/**
 * Whether the column says these words one after the other. It is no difference how many blanks or
 * line breaks stand between two of them: a page shows one blank, and a field makes one of every
 * line break that is pasted into it. The first comparison is the cheap one.
 */
export function says(column: AnyColumn, text: string): SQL {
  const words = text.trim().split(/\s+/)
  const inOrder = sql`${column} ilike ${words.map(containsPattern).join('')}`
  if (words.length === 1) return inOrder
  const phrase = words.map((word) => word.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')).join(BLANKS)
  return sql`(${inOrder} and ${column} ~* ${phrase})`
}

/** The values of an `in (…)`, bound and never spliced. */
export function inList(values: readonly (string | number)[]): SQL {
  return sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  )
}

/** `and <column> in (…)`; `column` is a constant from the query, never input. */
export function inProjects(column: string, projectIds: string[] | undefined): SQL {
  if (!projectIds) return sql``
  return sql`and ${sql.raw(column)} in (${inList(projectIds)})`
}
