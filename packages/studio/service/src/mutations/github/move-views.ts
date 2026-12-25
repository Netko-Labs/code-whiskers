import { savedQuery } from '@code-whiskers/studio-domain'
import { sql } from 'drizzle-orm'
import { asNames, type Rename } from '../../shared'
import type { Transaction } from './types'

/** Also where bun-sql stored the object as one JSON string. */
const PARAMS = sql.raw(`(params #>> '{}')::jsonb`)

/** Saved queries that look at an account look at it under its new login. */
export async function moveAccountViews(tx: Transaction, renames: Rename[]): Promise<void> {
  if (renames.length === 0) return
  await tx.execute(sql`
    UPDATE ${savedQuery} SET params = ${PARAMS} || jsonb_build_object('org', names.now)
    FROM ${asNames(renames)} WHERE lower(${PARAMS} ->> 'org') = lower(names.before)
  `)
}

/**
 * The same for a repository. The account beside it goes along, because an address whose repository
 * is another account's drops the repository.
 */
export async function moveRepositoryViews(tx: Transaction, renames: Rename[]): Promise<void> {
  await tx.execute(sql`
    UPDATE ${savedQuery} SET params = ${PARAMS} || jsonb_build_object('scope', names.now) || CASE
      WHEN lower(${PARAMS} ->> 'org') = split_part(lower(names.before), '/', 1)
      THEN jsonb_build_object('org', split_part(names.now, '/', 1)) ELSE '{}'::jsonb END
    FROM ${asNames(renames)} WHERE lower(${PARAMS} ->> 'scope') = lower(names.before)
  `)
}
