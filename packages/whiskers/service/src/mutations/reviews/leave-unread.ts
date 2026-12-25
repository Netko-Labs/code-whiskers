import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db, type Transaction } from '@code-whiskers/whiskers-repository'
import { desc, eq } from 'drizzle-orm'
import { announce } from '../../realtime'
import { isReviewOf, lockReviewState, only } from '../../shared/review-state'
import { isHeadOfOpenPull, place } from './admit-review'
import { NO_ROUND, PAUSED_SUMMARY } from './constants'
import type { AdmissionOptions, ReviewPush, UnreadAdmission } from './types'

/** Whether nobody read a push because reviews were paused when it was due. */
export const isLeftByPause = ({ status, summary }: Pick<Review, 'status' | 'summary'>): boolean =>
  status === 'superseded' && summary === PAUSED_SUMMARY

/** What an earlier delivery of the same news left, unless the whole diff is owed only since. */
async function leftBefore(
  tx: Transaction,
  push: ReviewPush,
  { isForced }: AdmissionOptions,
): Promise<Review | undefined> {
  const [newest] = await tx
    .select()
    .from(reviewTable)
    .where(isReviewOf(push))
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  if (newest?.headSha !== push.headSha || !isLeftByPause(newest)) return undefined
  return isForced && newest.diffScope !== 'full' ? undefined : newest
}

/**
 * Keeps a push of a paused repository as one that nobody read, in one step: no worker ever starts
 * it, and somebody can still ask for it once reviews are resumed.
 */
export const leaveUnread = async (
  push: ReviewPush,
  options: AdmissionOptions = {},
): Promise<UnreadAdmission> => {
  const admission = await db.transaction(async (tx): Promise<UnreadAdmission> => {
    await lockReviewState(tx)
    if (!(await isHeadOfOpenPull(tx, push))) return { outcome: 'outdated' }
    const known = await leftBefore(tx, push, options)
    if (known) return { outcome: 'unread', review: known }
    const placed = await place(tx, push, options)
    if (placed.outcome === 'outdated') return placed
    const { outcome, review } = placed
    // One that waits may have been asked for since the pause ended: whoever starts it looks.
    if (outcome !== 'admitted') return { outcome, review }
    const unread = await tx
      .update(reviewTable)
      .set({
        ...NO_ROUND,
        status: 'superseded',
        summary: PAUSED_SUMMARY,
        completedAt: new Date(),
      })
      .where(eq(reviewTable.id, review.id))
      .returning()
      .then(only)
    return { outcome: 'unread', review: unread }
  })
  if (admission.outcome === 'unread') announce('reviews')
  return admission
}
