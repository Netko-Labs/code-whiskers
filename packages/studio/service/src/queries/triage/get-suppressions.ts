import { triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm'
import type { SuppressionPage } from './types'

const SILENCING = ['dismissed', 'resolved', 'snoozed'] as const

/** Decisions in one answer. */
export const SUPPRESSION_LIMIT = 1_000

/**
 * A decision's place in the list, as `SuppressionsQuerySchema` takes it back. The time in full: a
 * `Date` is coarser than Postgres, and would skip some of them.
 */
const PLACE = sql<string>`to_char(${triageState.updatedAt}, 'YYYY-MM-DD"T"HH24:MI:SS.US') || '_' || ${triageState.id}`

function isAfter(place: string) {
  const [decidedAt, id] = place.split('_')
  return sql`(${triageState.updatedAt}, ${triageState.id}) < (${decidedAt}::timestamp, ${id}::uuid)`
}

/**
 * Findings the reviewer should not raise again on this repo, newest decision first, a page at a
 * time: those after the place `after`. An expired snooze no longer silences.
 */
export const getSuppressions = async (scope: string, after?: string): Promise<SuppressionPage> => {
  const rows = await db
    .select({
      place: PLACE,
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
        after ? isAfter(after) : undefined,
      ),
    )
    .orderBy(desc(triageState.updatedAt), desc(triageState.id))
    .limit(SUPPRESSION_LIMIT + 1)
  const page = rows.slice(0, SUPPRESSION_LIMIT)
  return {
    suppressions: page.map(({ place: _, ...suppression }) => suppression),
    next: rows.length > page.length ? (page.at(-1)?.place ?? null) : null,
  }
}
