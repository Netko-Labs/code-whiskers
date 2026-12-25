import { createLogger } from '@code-whiskers/logger'
import {
  type IssueDeleteRequest,
  triageActivity,
  triageComment,
  triageState,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, lte, ne } from 'drizzle-orm'
import { forgetIssueFirings } from '../../alerts'
import { authorizeTriageScope, PROJECT_SCOPE_PREFIX } from '../../queries/triage'
import { ISSUE_DELETION_TOPICS, realtimeBus } from '../../realtime'
import { deleteIssueInWhiskers, probeWhiskers } from '../../whiskers'
import { DELETION_SETTLES_MS } from './constants'
import type { IssueDeletion } from './types'

const logger = createLogger('studio-triage')

const projectIdOf = (scope: string) => scope.slice(PROJECT_SCOPE_PREFIX.length)

/**
 * First whiskers, then what studio has about it: false when whiskers did not say that the issue is
 * gone, and then nothing goes here. The entry of its deletion stays until it is settled.
 */
async function forgetIssue(scope: string, issueId: string, isSettled: boolean): Promise<boolean> {
  if (!(await deleteIssueInWhiskers(projectIdOf(scope), issueId))) return false
  const isAbout = (table: typeof triageState | typeof triageComment | typeof triageActivity) =>
    and(eq(table.scope, scope), eq(table.itemKind, 'issue'), eq(table.itemRef, issueId))
  const isGoing = isSettled ? undefined : ne(triageActivity.kind, 'deleted')
  await db.transaction(async (tx) => {
    await tx.delete(triageState).where(isAbout(triageState))
    await tx.delete(triageComment).where(isAbout(triageComment))
    await tx.delete(triageActivity).where(and(isAbout(triageActivity), isGoing))
    await forgetIssueFirings(tx, projectIdOf(scope), issueId)
  })
  realtimeBus.publish(ISSUE_DELETION_TOPICS)
  return true
}

/**
 * Studio leads: it knows who asks, and can ask whiskers again. An entry in the issue's history says
 * that it is deleted before anything goes, and goes last. By that entry `finishIssueDeletions` takes
 * up what broke off, whether whiskers, studio or its database went away.
 */
export const deleteIssue = async (
  userId: string,
  { scope: asked, issueId }: IssueDeleteRequest,
): Promise<IssueDeletion> => {
  const authorized = await authorizeTriageScope(userId, asked)
  if (!authorized) return 'forbidden'
  if ((await probeWhiskers()).status !== 'ok') return 'away'

  const { scope } = authorized
  await db
    .insert(triageActivity)
    .values({ scope, itemKind: 'issue', itemRef: issueId, kind: 'deleted', actorUserId: userId })
  logger.info({ userId, projectId: projectIdOf(scope), issueId }, 'issue deleted')
  const isGone = await forgetIssue(scope, issueId, false).catch((error) => {
    logger.warn({ issueId, err: error }, 'what is left of a deleted issue waits for the sweep')
    return false
  })
  return isGone ? 'gone' : 'going'
}

/**
 * Also takes what was on its way when the issue went: a comment, a decision or an alert of the same
 * second would belong to an issue that is not there any more.
 */
export const finishIssueDeletions = async (now: Date): Promise<void> => {
  const deletions = await db
    .selectDistinct({ scope: triageActivity.scope, issueId: triageActivity.itemRef })
    .from(triageActivity)
    .where(
      and(
        eq(triageActivity.kind, 'deleted'),
        lte(triageActivity.createdAt, new Date(now.getTime() - DELETION_SETTLES_MS)),
      ),
    )
  for (const { scope, issueId } of deletions) await forgetIssue(scope, issueId, true)
}
