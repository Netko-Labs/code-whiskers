import type { Review } from '@code-whiskers/whiskers-domain'
import { eq, sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

/** GitHub ignores case in names and an agent types them as it likes; rows keep GitHub's spelling. */
export const isNamed = (column: PgColumn, name: string) =>
  eq(sql`lower(${column})`, name.toLowerCase())

/** Rows hold whole shas, agents send the first letters of one. */
export const isCommit = (column: PgColumn, sha: string) =>
  sql<boolean>`starts_with(${column}, ${sha.toLowerCase()})`

export const isReviewOfCommit = ({ headSha }: Review, sha: string): boolean =>
  headSha.startsWith(sha.toLowerCase())
