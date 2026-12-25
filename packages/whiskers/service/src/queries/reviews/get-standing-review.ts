import { pullRequestTable, type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, or } from 'drizzle-orm'
import {
  isPullRequestOfReview,
  isSameBase,
  isWordOnEveryCommit,
  type ReviewedPull,
} from '../../shared/review-state'
import { isCommit, isNamed, isReviewOfCommit } from './utils'

/**
 * The review whose verdict is still the last word on a commit. It is about the base branch the pull
 * request has now: with another one the commit is the same and the diff is not. No other review of
 * the commit was asked for since, be it waiting, running or broken, nor a whole read of any commit.
 * Nor did a review of another commit finish since: after a push back, what people decided meanwhile
 * is only in that one.
 */
export const getStandingReview = async (
  { owner, repo, prNumber }: ReviewedPull,
  sha: string,
): Promise<Review | null> => {
  const [last] = await db
    .select({ review: reviewTable, baseRef: pullRequestTable.baseRef })
    .from(reviewTable)
    .leftJoin(pullRequestTable, isPullRequestOfReview)
    .where(
      and(
        isNamed(reviewTable.owner, owner),
        isNamed(reviewTable.repo, repo),
        eq(reviewTable.prNumber, prNumber),
        or(isCommit(reviewTable.headSha, sha), isWordOnEveryCommit),
      ),
    )
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  if (!last) return null
  const { review, baseRef } = last
  const isLastWord = review.status === 'completed' && isReviewOfCommit(review, sha)
  return isLastWord && isSameBase(review.baseRef, baseRef) ? review : null
}

export const hasStandingVerdict = async (pull: ReviewedPull, sha: string): Promise<boolean> =>
  (await getStandingReview(pull, sha)) !== null
