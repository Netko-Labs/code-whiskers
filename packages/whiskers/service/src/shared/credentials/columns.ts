import { type SQLWrapper, sql } from 'drizzle-orm'
import { withoutCredentials } from './texts'

/** Older issue titles and event messages still carry terminal colors and unmasked values. */
export const columnWithoutCredentials = (text: SQLWrapper) =>
  sql<string>`${text}`.mapWith((value: string) => withoutCredentials(Bun.stripANSI(value)))
