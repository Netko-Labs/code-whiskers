import { type SQLWrapper, sql } from 'drizzle-orm'
import { withoutCredentials } from './texts'

/** For rows older than the mask, which hold their text as it was sent. */
export const columnWithoutCredentials = (text: SQLWrapper) =>
  sql<string>`${text}`.mapWith(withoutCredentials)
