import { REFUSED_KINDS, usageDayTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray } from 'drizzle-orm'
import { ingestLimits } from '../../limits'
import type { RefusedToday } from './types'

/** By project, up to the last pass; whoever had nothing turned away since midnight UTC is not in it. */
export const getRefusedToday = async (now = new Date()): Promise<Map<string, RefusedToday>> => {
  const rows = await db
    .select()
    .from(usageDayTable)
    .where(
      and(
        eq(usageDayTable.day, now.toISOString().slice(0, 10)),
        inArray(usageDayTable.kind, Object.values(REFUSED_KINDS)),
      ),
    )
  const countOf = (projectId: string, kind: string) =>
    rows.find((row) => row.projectId === projectId && row.kind === kind)?.count ?? 0
  return new Map(
    rows.map(({ projectId }) => [
      projectId,
      {
        errors: countOf(projectId, REFUSED_KINDS.errors),
        telemetry: countOf(projectId, REFUSED_KINDS.telemetry),
        perMinute: ingestLimits(),
      },
    ]),
  )
}
