import { repository } from '@code-whiskers/studio-domain'
import { and, eq, type SQL, sql } from 'drizzle-orm'
import type { RepositoryScope } from '../../shared'

/** GitHub names are case-insensitive; the row carries the canonical casing. */
export const isRepositoryNamed = ({ owner, name }: RepositoryScope): SQL | undefined =>
  and(
    eq(sql`lower(${repository.owner})`, owner.toLowerCase()),
    eq(sql`lower(${repository.name})`, name.toLowerCase()),
  )
