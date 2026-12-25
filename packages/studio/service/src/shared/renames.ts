import { type SQL, sql } from 'drizzle-orm'
import type { Rename } from './types'

/** Names from before and now to join with, `names`. In one statement two may swap theirs. */
export const asNames = (renames: Rename[]): SQL => {
  const rows = renames.map(({ from, to }) => sql`(${from}::text, ${to}::text)`)
  return sql`(VALUES ${sql.join(rows, sql`, `)}) AS names(before, now)`
}
