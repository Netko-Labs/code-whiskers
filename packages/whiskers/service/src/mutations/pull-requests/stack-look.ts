import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, isNull, lte } from 'drizzle-orm'
import { isPullRequest, type ReviewedPull } from '../../shared/review-state'
import { STACK_LOOK_MS } from './constants'

/** Asks for a look at whether GitHub still counts the verdict; one that is due already will do. */
export const askStackLook = async (pull: ReviewedPull): Promise<void> => {
  await db
    .update(pullRequestTable)
    .set({ stackDueAt: new Date() })
    .where(and(isPullRequest(pull), isNull(pullRequestTable.stackDueAt)))
}

/** Until when this worker alone may look; null when no look is due, or another worker has it. */
export const takeStackLook = async (pull: ReviewedPull): Promise<Date | null> => {
  const now = new Date()
  const [taken] = await db
    .update(pullRequestTable)
    .set({ stackDueAt: new Date(now.getTime() + STACK_LOOK_MS) })
    .where(and(isPullRequest(pull), lte(pullRequestTable.stackDueAt, now)))
    .returning({ until: pullRequestTable.stackDueAt })
  return taken?.until ?? null
}

/**
 * Ends a look that was taken, or puts it off to `dueAt`. One that was asked for since, because the
 * pull request joined another stack, stays due.
 */
export const endStackLook = async (
  pull: ReviewedPull,
  until: Date,
  dueAt: Date | null,
): Promise<void> => {
  await db
    .update(pullRequestTable)
    .set({ stackDueAt: dueAt })
    .where(and(isPullRequest(pull), eq(pullRequestTable.stackDueAt, until)))
}

/** Forgets a look that was due by then: no verdict stands that it could be about. */
export const dropStackLook = async (pull: ReviewedPull, by: Date): Promise<void> => {
  await db
    .update(pullRequestTable)
    .set({ stackDueAt: null })
    .where(and(isPullRequest(pull), lte(pullRequestTable.stackDueAt, by)))
}
