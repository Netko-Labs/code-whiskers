import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, asc, eq, inArray, notInArray, or } from 'drizzle-orm'
import { announce } from '../../realtime'
import {
  isAliveSince,
  isQuietSince,
  isSamePull,
  lockReviewState,
  only,
} from '../../shared/review-state'
import type { ReviewUsage } from './types'

/**
 * Starts the review that has waited longest, if fewer than `limit` are running and none of them is
 * of the same pull request. Both are counted in the table, so they hold across containers.
 */
export const claimNextReview = async (
  limit: number,
  aliveSince: Date,
): Promise<Review | undefined> => {
  const claimed = await db.transaction(async (tx) => {
    await lockReviewState(tx)
    const running = await tx
      .select({ owner: reviewTable.owner, repo: reviewTable.repo, prNumber: reviewTable.prNumber })
      .from(reviewTable)
      .where(and(eq(reviewTable.status, 'running'), isAliveSince(aliveSince)))
    if (running.length >= limit) return undefined
    const waiting = await tx
      .select({
        id: reviewTable.id,
        owner: reviewTable.owner,
        repo: reviewTable.repo,
        prNumber: reviewTable.prNumber,
      })
      .from(reviewTable)
      .where(eq(reviewTable.status, 'pending'))
      .orderBy(asc(reviewTable.createdAt))
    const next = waiting.find((review) => !running.some((other) => isSamePull(other, review)))
    if (!next) return undefined
    return tx
      .update(reviewTable)
      .set({ status: 'running', startedAt: new Date(), heartbeatAt: new Date() })
      .where(eq(reviewTable.id, next.id))
      .returning()
      .then(only)
  })
  if (claimed) announce('reviews')
  return claimed
}

/** Waiting reviews belong to whoever works the queue, a running one only to its own process. */
export const touchReviews = async (runningIds: string[]): Promise<void> => {
  await db
    .update(reviewTable)
    .set({ heartbeatAt: new Date() })
    .where(
      or(
        eq(reviewTable.status, 'pending'),
        and(eq(reviewTable.status, 'running'), inArray(reviewTable.id, runningIds)),
      ),
    )
}

/**
 * A process that is about to stop hands a review over, with what it spent on it. `quietSince` is as
 * long ago as makes it lost at the next look, and no longer: to everyone else it is still running.
 */
export const releaseReview = async (
  id: string,
  kept: ReviewUsage & Partial<Pick<Review, 'loopVerdict'>>,
  quietSince: Date,
): Promise<void> => {
  await db
    .update(reviewTable)
    .set({ ...kept, heartbeatAt: quietSince })
    .where(and(eq(reviewTable.status, 'running'), eq(reviewTable.id, id)))
}

/**
 * Running reviews whose process went quiet, now this one's to close. Two containers that look at
 * the same moment never get the same row: the first one's touch makes it alive again.
 */
export const claimLostReviews = async (quietSince: Date, ownIds: string[]): Promise<Review[]> =>
  await db
    .update(reviewTable)
    .set({ heartbeatAt: new Date() })
    .where(
      and(
        eq(reviewTable.status, 'running'),
        isQuietSince(quietSince),
        notInArray(reviewTable.id, ownIds),
      ),
    )
    .returning()
