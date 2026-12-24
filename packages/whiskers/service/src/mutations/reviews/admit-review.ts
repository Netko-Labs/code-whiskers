import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, or } from 'drizzle-orm'
import { announce } from '../../realtime'
import {
  isPullRequest,
  isReviewOf,
  lockReviewState,
  only,
  type Transaction,
} from '../../shared/review-state'
import type { AdmissionOptions, ReviewAdmission, ReviewPush } from './types'

/** Only the head of an open pull request is worth a review; a late webhook may speak of an older one. */
export async function isHeadOfOpenPull(tx: Transaction, push: ReviewPush): Promise<boolean> {
  const [pull] = await tx
    .select({ state: pullRequestTable.state, headSha: pullRequestTable.headSha })
    .from(pullRequestTable)
    .where(isPullRequest(push))
  return !pull || (pull.state === 'open' && (!pull.headSha || pull.headSha === push.headSha))
}

/**
 * Whether a whole read was asked for and no review has finished since. The next one owes it then:
 * after a new base branch, the last verdict is no base to read only the changes from.
 */
async function isWholeReadOwed(tx: Transaction, push: ReviewPush): Promise<boolean> {
  const [last] = await tx
    .select({ status: reviewTable.status })
    .from(reviewTable)
    .where(
      and(
        isReviewOf(push),
        or(eq(reviewTable.status, 'completed'), eq(reviewTable.diffScope, 'full')),
      ),
    )
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  return last !== undefined && last.status !== 'completed'
}

/**
 * Gives a push its place in the queue. The queue is the `review` table itself: a `pending` row that
 * any worker may start, so a push survives the process that heard of it. One review per push,
 * unless a person asks for another.
 */
export const admitReview = async (
  push: ReviewPush,
  { isForced = false, isReplacing = false }: AdmissionOptions = {},
): Promise<ReviewAdmission> => {
  const admission = await db.transaction(async (tx): Promise<ReviewAdmission> => {
    await lockReviewState(tx)
    if (!(await isHeadOfOpenPull(tx, push))) return { outcome: 'outdated' }

    const known = await tx
      .select()
      .from(reviewTable)
      .where(
        and(
          isReviewOf(push),
          or(eq(reviewTable.headSha, push.headSha), eq(reviewTable.status, 'completed')),
        ),
      )
      .orderBy(desc(reviewTable.createdAt))
    const ofCommit = known.filter(({ headSha }) => headSha === push.headSha)
    const waiting = ofCommit.find(({ status }) => status === 'pending')
    if (waiting) {
      if (isForced) {
        await tx
          .update(reviewTable)
          .set({ diffScope: 'full' })
          .where(eq(reviewTable.id, waiting.id))
      }
      return { outcome: 'waiting', review: waiting }
    }
    const running = ofCommit.find(({ status }) => status === 'running')
    if (running && !isReplacing) return { outcome: 'running', review: running }
    // The rule of `getStandingReview`: a verdict that was to be replaced does not return when its
    // replacement broke, nor does one from before a later round when its commit is pushed again.
    const [last] = known
    if (last?.status === 'completed' && last.headSha === push.headSha && !isForced) {
      return { outcome: 'reviewed', review: last }
    }

    const review = await tx
      .insert(reviewTable)
      .values({
        ...push,
        status: 'pending',
        heartbeatAt: new Date(),
        // The scope is known up front only when the whole diff was asked for.
        diffScope: isForced || (await isWholeReadOwed(tx, push)) ? 'full' : null,
      })
      .returning()
      .then(only)
    return { outcome: 'admitted', review }
  })
  if (admission.outcome === 'admitted') announce('reviews')
  return admission
}
