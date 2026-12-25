import {
  ACTIVE_REVIEW_STATUSES,
  findingTable,
  INTERRUPTED_PREFIX,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, eq, inArray, like, ne } from 'drizzle-orm'
import { announce } from '../../realtime'
import { isReviewOf, lockReviewState, only } from '../../shared/review-state'
import { isHeadOfOpenPull } from './admit-review'
import { INTERRUPTED_LATE_SUMMARY, INTERRUPTED_SUMMARY, NO_ROUND } from './constants'
import type { RestartOutcome } from './types'

/**
 * Closes a review whose process stopped and puts its push back in the queue, in one step: a crash
 * in between cannot lose the push. Not a failure, since nothing was wrong with the push; unless it
 * happened `maxRestarts` times before, when the push itself is what stops the worker.
 */
export const restartReview = async (lost: Review, maxRestarts: number): Promise<RestartOutcome> => {
  const outcome = await db.transaction(async (tx): Promise<RestartOutcome> => {
    await lockReviewState(tx)
    const [row] = await tx
      .select({ status: reviewTable.status })
      .from(reviewTable)
      .where(eq(reviewTable.id, lost.id))
      .for('update')
    // Its worker was slow, not gone.
    if (row?.status !== 'running') return 'finished'
    const isSamePush = and(isReviewOf(lost), eq(reviewTable.headSha, lost.headSha))
    const { interruptions } = await tx
      .select({ interruptions: count() })
      .from(reviewTable)
      .where(
        and(
          isSamePush,
          eq(reviewTable.status, 'superseded'),
          like(reviewTable.summary, `${INTERRUPTED_PREFIX}%`),
        ),
      )
      .then(only)
    if (interruptions >= maxRestarts) return 'exhausted'

    const isStillWanted = await isHeadOfOpenPull(tx, lost)
    await tx.delete(findingTable).where(eq(findingTable.reviewId, lost.id))
    await tx
      .update(reviewTable)
      .set({
        ...NO_ROUND,
        status: 'superseded',
        summary: isStillWanted ? INTERRUPTED_SUMMARY : INTERRUPTED_LATE_SUMMARY,
        completedAt: new Date(),
      })
      .where(eq(reviewTable.id, lost.id))
    if (!isStillWanted) return 'outdated'

    const others = await tx
      .select({ id: reviewTable.id })
      .from(reviewTable)
      .where(
        and(
          isSamePush,
          ne(reviewTable.id, lost.id),
          inArray(reviewTable.status, ACTIVE_REVIEW_STATUSES),
        ),
      )
    if (others.length > 0) return 'restarted'
    await tx.insert(reviewTable).values({
      owner: lost.owner,
      repo: lost.repo,
      prNumber: lost.prNumber,
      repositoryId: lost.repositoryId,
      installationId: lost.installationId,
      headSha: lost.headSha,
      headRef: lost.headRef,
      title: lost.title,
      author: lost.author,
      additions: lost.additions,
      deletions: lost.deletions,
      status: 'pending',
      heartbeatAt: new Date(),
      diffScope: lost.diffScope,
      isAsked: lost.isAsked,
    })
    return 'restarted'
  })
  announce('reviews')
  return outcome
}
