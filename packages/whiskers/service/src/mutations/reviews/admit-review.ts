import { type PullRequest, pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db, type Transaction } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, or } from 'drizzle-orm'
import { hasReviewToReplace } from '../../queries'
import { announce } from '../../realtime'
import {
  isPullRequest,
  isPullRequestOfReview,
  isReviewOf,
  isSameBase,
  isWordOnEveryCommit,
  lockReviewState,
  only,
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

/** `admitReview` as a step of a transaction that holds the lock, for a push known to be the head. */
export async function place(
  tx: Transaction,
  push: ReviewPush,
  { isForced = false, isRepeated = false, isReplacing = false }: AdmissionOptions,
): Promise<ReviewAdmission> {
  // The rule of `getStandingReview`: only the last word on a commit counts. A verdict that was to be
  // replaced does not return when its replacement broke, and a review from before a later round, or
  // before an order to read everything, counts for nothing once its commit is pushed again.
  const [last] = await tx
    .select({ review: reviewTable, baseRef: pullRequestTable.baseRef })
    .from(reviewTable)
    .leftJoin(pullRequestTable, isPullRequestOfReview)
    .where(and(isReviewOf(push), or(eq(reviewTable.headSha, push.headSha), isWordOnEveryCommit)))
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  const own = last?.review.headSha === push.headSha ? last.review : undefined
  // A new base branch has the whole diff looked at too, but nobody asked for that.
  const isAsked = isForced && !isReplacing
  if (own?.status === 'pending') {
    if (isForced) {
      await tx
        .update(reviewTable)
        .set({ diffScope: 'full', isAsked: isAsked || own.isAsked })
        .where(eq(reviewTable.id, own.id))
    }
    return { outcome: 'waiting', review: own }
  }
  if (own?.status === 'running' && !isReplacing) {
    // It may be over before it has read anything, and then whatever comes next owes the reading.
    if (isAsked) await tx.update(reviewTable).set({ isAsked }).where(eq(reviewTable.id, own.id))
    return { outcome: 'running', review: own }
  }
  const isReviewed = own?.status === 'completed' && isSameBase(own.baseRef, last?.baseRef)
  if (isReviewed && !isForced && !isRepeated) return { outcome: 'reviewed', review: own }

  const review = await tx
    .insert(reviewTable)
    .values({
      ...push,
      status: 'pending',
      heartbeatAt: new Date(),
      // The scope is known up front only when the whole diff was asked for.
      diffScope: isForced ? 'full' : null,
      isAsked,
    })
    .returning()
    .then(only)
  return { outcome: 'admitted', review }
}

/**
 * Gives a push its place in the queue. The queue is the `review` table itself: a `pending` row that
 * any worker may start, so a push survives the process that heard of it. One review per push and
 * base branch, unless somebody asks for another.
 */
export const admitReview = async (
  push: ReviewPush,
  options: AdmissionOptions = {},
): Promise<ReviewAdmission> => {
  const admission = await db.transaction(async (tx): Promise<ReviewAdmission> => {
    await lockReviewState(tx)
    if (!(await isHeadOfOpenPull(tx, push))) return { outcome: 'outdated' }
    return await place(tx, push, options)
  })
  if (admission.outcome === 'admitted') announce('reviews')
  return admission
}

/**
 * The pull request goes into another branch now, so every verdict on it is about another diff. Part
 * of the transaction that stores the branch: a push heard of in between would find neither the old
 * branch nor the order to read it whole. Null when no review of it counted.
 */
export async function replaceReviews(
  tx: Transaction,
  { owner, repo, number: prNumber, headSha, ...pull }: PullRequest,
): Promise<ReviewAdmission | null> {
  const ref = { owner, repo, prNumber }
  if (!headSha || !(await hasReviewToReplace(ref, tx))) return null
  const { repositoryId, installationId, headRef, title, author } = pull
  const push = { ...ref, headSha, repositoryId, installationId, headRef, title, author }
  return await place(tx, push, { isForced: true, isReplacing: true })
}
