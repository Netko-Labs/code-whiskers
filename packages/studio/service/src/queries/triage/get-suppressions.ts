import { triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm'
import type { SuppressionPage } from './types'

const SILENCING = ['dismissed', 'resolved', 'snoozed'] as const

/** Decisions in one answer. */
export const SUPPRESSION_LIMIT = 1_000

/** Compared inside Postgres: its times are finer than a `Date`, which would skip some of them. */
const isOlderThan = (id: string) =>
  sql`(${triageState.updatedAt}, ${triageState.id}) < (
    select last.updated_at, last.id from ${triageState} as last where last.id = ${id}
  )`

/**
 * Findings the reviewer should not raise again on this repo, newest decision first, a page at a
 * time: those after the decision `after`. An expired snooze no longer silences.
 */
export const getSuppressions = async (scope: string, after?: string): Promise<SuppressionPage> => {
  const rows = await db
    .select({
      id: triageState.id,
      itemKind: triageState.itemKind,
      itemRef: triageState.itemRef,
      status: triageState.status,
      note: triageState.note,
    })
    .from(triageState)
    .where(
      and(
        eq(triageState.scope, scope),
        eq(triageState.itemKind, 'finding'),
        inArray(triageState.status, [...SILENCING]),
        or(isNull(triageState.snoozedUntil), gt(triageState.snoozedUntil, new Date())),
        after ? isOlderThan(after) : undefined,
      ),
    )
    .orderBy(desc(triageState.updatedAt), desc(triageState.id))
    .limit(SUPPRESSION_LIMIT + 1)
  const page = rows.slice(0, SUPPRESSION_LIMIT)
  return {
    suppressions: page.map(({ id: _, ...suppression }) => suppression),
    next: rows.length > page.length ? (page.at(-1)?.id ?? null) : null,
  }
}
