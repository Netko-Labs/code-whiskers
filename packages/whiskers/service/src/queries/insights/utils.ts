import { type SQL, sql } from 'drizzle-orm'
import {
  HOTSPOT_DIRECTORY_DEPTH,
  LOG_MASKS,
  LOG_PATTERN_CHARS,
  LOG_PATTERN_READ_CHARS,
} from './constants'

/** `apps/studio/src/components/x.tsx` → `apps/studio/src`; a root file sits in `.`. */
export function directoryOf(file: string, depth = HOTSPOT_DIRECTORY_DEPTH): string {
  const directories = file.split('/').slice(0, -1).filter(Boolean)
  return directories.slice(0, depth).join('/') || '.'
}

/** Raw SQL returns Date objects; stringifying one drops its milliseconds. */
export function asDate(value: unknown): Date {
  return value instanceof Date ? value : new Date(String(value))
}

/**
 * Two log lines are the same problem when they differ only in ids, counts, times and quoted
 * values — `user 42 failed` and `user 97 failed` group together. The start of a line decides.
 */
export function logPattern(message: string): string {
  return LOG_MASKS.reduce(
    (text, [varying, mask]) => text.replace(varying, mask),
    message.slice(0, LOG_PATTERN_READ_CHARS),
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LOG_PATTERN_CHARS)
}

/** `and <column> in (…)` for raw SQL; `column` is a constant from the query, never input. */
export function inProjects(column: string, projectIds: string[] | undefined): SQL {
  if (!projectIds) return sql``
  return sql`and ${sql.raw(column)} in (${sql.join(
    projectIds.map((id) => sql`${id}`),
    sql`, `,
  )})`
}
