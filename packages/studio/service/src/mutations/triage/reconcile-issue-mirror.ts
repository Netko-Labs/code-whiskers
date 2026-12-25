import { MAX_BULK_TRIAGE, triageState } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, asc, eq, gt, isNull, notInArray, or } from 'drizzle-orm'
import { PROJECT_SCOPE_PREFIX } from '../../queries/triage'
import { realtimeBus } from '../../realtime'
import { mirrorIssueLifecycle } from '../../whiskers'
import { MIRROR_REST_MAX_MS, MIRROR_SWEEP_BATCH, UUID_PATTERN } from './constants'
import { markMirrored } from './mark-mirrored'
import type { MirrorGroup, MirrorRest, MirrorRow } from './types'
import { chunks, lifecycleOf } from './utils'

/** The decisions whiskers refused, by row. A restart forgets them, and each is tried once more. */
const resting = new Map<string, MirrorRest>()

/** Whiskers may take it after its next update, so each rest is as long as it has waited so far. */
function rest(rows: MirrorRow[], now: Date): void {
  for (const { id, updatedAt } of rows) {
    const waitedMs = Math.min(now.getTime() - updatedAt.getTime(), MIRROR_REST_MAX_MS)
    resting.set(id, { since: now, until: new Date(now.getTime() + waitedMs) })
  }
}

/** Decided again since it was refused, it is another decision. */
function isResting({ id, updatedAt }: Pick<MirrorRow, 'id' | 'updatedAt'>): boolean {
  const { since } = resting.get(id) ?? {}
  return !!since && updatedAt <= since
}

/** What rests is left out here already, or enough of it would fill the batch. */
function isUnmirrored() {
  const refusedAt = [...resting.values()].map(({ since }) => since.getTime())
  return and(
    eq(triageState.itemKind, 'issue'),
    isNull(triageState.mirroredAt),
    refusedAt.length > 0
      ? or(
          notInArray(triageState.id, [...resting.keys()]),
          gt(triageState.updatedAt, new Date(Math.min(...refusedAt))),
        )
      : undefined,
  )
}

/**
 * Pushes issue decisions whiskers has not taken yet: write-throughs that failed, and every
 * decision made before whiskers kept a mirror. Each push is bound to the row's project, and
 * whiskers ignores ids outside it. A resolve keeps the time it was made: a release that shipped
 * since then is the next one. Rows with nothing to push are marked done. One whiskers refuses does
 * not hold up those decided after it, and is tried again ever less often.
 * Returns how many decisions were settled.
 */
export const reconcileIssueMirror = async (startedAt = new Date()): Promise<number> => {
  for (const [id, { until }] of resting) if (until <= startedAt) resting.delete(id)
  const unmirrored: MirrorRow[] = await db
    .select({
      id: triageState.id,
      scope: triageState.scope,
      itemRef: triageState.itemRef,
      status: triageState.status,
      resolveMode: triageState.resolveMode,
      archiveMode: triageState.archiveMode,
      archiveValue: triageState.archiveValue,
      snoozedUntil: triageState.snoozedUntil,
      updatedAt: triageState.updatedAt,
    })
    .from(triageState)
    .where(isUnmirrored())
    .orderBy(asc(triageState.updatedAt))
    .limit(MIRROR_SWEEP_BATCH)
  const rows = unmirrored.filter((row) => !isResting(row))

  const groups = new Map<string, MirrorGroup>()
  const nothingToPush: string[] = []
  for (const row of rows) {
    const projectId = row.scope.startsWith(PROJECT_SCOPE_PREFIX)
      ? row.scope.slice(PROJECT_SCOPE_PREFIX.length)
      : ''
    const lifecycle = projectId && UUID_PATTERN.test(row.itemRef) ? lifecycleOf(row) : null
    if (!lifecycle) {
      nothingToPush.push(row.id)
      continue
    }
    const key = JSON.stringify({ projectId, lifecycle })
    const group = groups.get(key) ?? { projectId, lifecycle, rows: [] }
    group.rows.push(row)
    groups.set(key, group)
  }

  let settled = nothingToPush.length
  await markMirrored(nothingToPush, startedAt)
  for (const { projectId, lifecycle, rows: grouped } of groups.values()) {
    for (const batch of chunks(grouped, MAX_BULK_TRIAGE)) {
      const { issues, isAway } = await mirrorIssueLifecycle({
        ...lifecycle,
        projectId,
        issueIds: batch.map((row) => row.itemRef),
        ...(lifecycle.status === 'resolved' && {
          restore: batch.map((row) => ({ issueId: row.itemRef, resolvedAt: row.updatedAt })),
        }),
      })
      if (isAway) return settled
      if (!issues) {
        rest(batch, startedAt)
        continue
      }
      await markMirrored(
        batch.map((row) => row.id),
        startedAt,
      )
      settled += batch.length
      realtimeBus.publish(['issues'])
    }
  }
  return settled
}
