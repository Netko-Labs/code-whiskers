import { eventTable, ISSUE_TRANSITIONS, issueTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, gt, lte, or } from 'drizzle-orm'
import { columnWithoutCredentials } from '../../shared/credentials'
import type { Reopening, ReopeningCause } from './types'

/** Every time an issue came back since then, the oldest first. */
export async function getReopenings(since: Date): Promise<Reopening[]> {
  const issues = await db
    .select({
      issueId: issueTable.id,
      regressed: issueTable.regressedAt,
      unarchived: issueTable.unarchivedAt,
    })
    .from(issueTable)
    .where(or(gt(issueTable.regressedAt, since), gt(issueTable.unarchivedAt, since)))
  return issues
    .flatMap(({ issueId, ...stamps }) =>
      ISSUE_TRANSITIONS.flatMap((kind) => {
        const at = stamps[kind]
        return at && at > since ? [{ issueId, kind, at }] : []
      }),
    )
    .sort((a, b) => a.at.getTime() - b.at.getTime())
}

/** The newest event there was by then: the one it came back on, unless its snooze was over. */
export async function getReopeningCause({
  issueId,
  at,
}: Reopening): Promise<ReopeningCause | undefined> {
  const [cause] = await db
    .select({
      id: eventTable.id,
      issueId: eventTable.issueId,
      projectId: eventTable.projectId,
      receivedAt: eventTable.receivedAt,
      release: eventTable.release,
      message: columnWithoutCredentials(eventTable.message),
      level: eventTable.level,
      environment: eventTable.environment,
    })
    .from(eventTable)
    .where(and(eq(eventTable.issueId, issueId), lte(eventTable.receivedAt, at)))
    .orderBy(desc(eventTable.receivedAt))
    .limit(1)
  return cause
}
