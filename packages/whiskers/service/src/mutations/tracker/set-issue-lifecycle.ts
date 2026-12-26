import {
  type IssueLifecycleBody,
  type IssueRestore,
  issueTable,
  releaseTable,
} from '@code-whiskers/whiskers-domain'
import { db, type Transaction } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray, ne, sql } from 'drizzle-orm'
import { DELETED_FINGERPRINT, REOPENED } from './constants'
import type { IssueLifecycle, IssuePatch } from './types'

const NOT_RESOLVED = { resolvedInRelease: null, resolvedAt: null } as const
const NOT_ARCHIVED = { archivedUntil: null, archiveUntilEvents: null, archiveUntilUsers: null }

const LIFECYCLE_COLUMNS = {
  id: issueTable.id,
  projectId: issueTable.projectId,
  status: issueTable.status,
  resolvedInRelease: issueTable.resolvedInRelease,
  resolvedAt: issueTable.resolvedAt,
  archivedUntil: issueTable.archivedUntil,
  archiveUntilEvents: issueTable.archiveUntilEvents,
  archiveUntilUsers: issueTable.archiveUntilUsers,
  regressedAt: issueTable.regressedAt,
  unarchivedAt: issueTable.unarchivedAt,
  eventCount: issueTable.eventCount,
  userCount: issueTable.userCount,
  lastRelease: issueTable.lastRelease,
}

/** Not the one that failed last: an old client goes on sending after newer ones are out. */
const NEWEST_RELEASE = sql`(
  select ${releaseTable.version} from ${releaseTable}
  where ${releaseTable.projectId} = ${issueTable.projectId}
  order by ${releaseTable.firstSeen} desc limit 1
)`

/** Targets are computed from the row's own counts, so one statement serves a whole selection. */
function patchOf(body: IssueLifecycleBody, now: Date): IssuePatch {
  if (body.status === 'unresolved') return REOPENED
  if (body.status === 'resolved') {
    const isNextRelease = body.resolve?.mode === 'next_release'
    return {
      ...NOT_ARCHIVED,
      status: 'resolved',
      resolvedAt: now,
      // No release seen yet means there is no "next" one to wait for: it resolves now.
      resolvedInRelease: isNextRelease
        ? sql`case when ${issueTable.lastRelease} is not null
            then coalesce(${NEWEST_RELEASE}, ${issueTable.lastRelease}) end`
        : null,
    }
  }
  const archive = body.archive ?? { mode: 'forever' }
  return {
    ...NOT_RESOLVED,
    ...NOT_ARCHIVED,
    status: 'archived',
    ...(archive.mode === 'until' && { archivedUntil: archive.until }),
    ...(archive.mode === 'events' && {
      archiveUntilEvents: sql`${issueTable.eventCount} + ${archive.count}`,
    }),
    ...(archive.mode === 'users' && {
      archiveUntilUsers: sql`${issueTable.userCount} + ${archive.count}`,
    }),
  }
}

/** What the decision held before, over what it would hold if it were made now. */
function heldPatchOf(status: IssueLifecycleBody['status'], held: IssueRestore, now: Date) {
  const { resolvedAt, resolvedInRelease, archiveUntilEvents, archiveUntilUsers } = held
  const patch: IssuePatch =
    status === 'resolved'
      ? {
          ...(resolvedAt && { resolvedAt: resolvedAt < now ? resolvedAt : now }),
          ...(resolvedInRelease && { resolvedInRelease }),
        }
      : {
          ...(archiveUntilEvents && { archiveUntilEvents }),
          ...(archiveUntilUsers && { archiveUntilUsers }),
        }
  return status !== 'unresolved' && Object.keys(patch).length > 0 ? patch : null
}

/** Only the authorized project's issues change, and only those come back. One on its way out is none. */
export const lifecycleUpdateOf = (
  body: Omit<IssueLifecycleBody, 'restore'>,
  now: Date,
  on: Transaction | typeof db = db,
) =>
  on
    .update(issueTable)
    .set(patchOf(body, now))
    .where(
      and(
        eq(issueTable.projectId, body.projectId),
        inArray(issueTable.id, body.issueIds),
        ne(issueTable.fingerprint, DELETED_FINGERPRINT),
      ),
    )

/** `restore` is an undo: each issue it names goes back to exactly the decision it had. */
export const setIssueLifecycle = async ({
  restore = [],
  ...body
}: IssueLifecycleBody): Promise<IssueLifecycle[]> => {
  const now = new Date()
  return await db.transaction(async (tx) => {
    const decided = await lifecycleUpdateOf(body, now, tx).returning(LIFECYCLE_COLUMNS)
    const rows = new Map(decided.map((row) => [row.id, row]))
    for (const held of restore) {
      const patch = rows.has(held.issueId) ? heldPatchOf(body.status, held, now) : null
      if (!patch) continue
      const [row] = await tx
        .update(issueTable)
        .set(patch)
        .where(eq(issueTable.id, held.issueId))
        .returning(LIFECYCLE_COLUMNS)
      if (row) rows.set(row.id, row)
    }
    return [...rows.values()]
  })
}
