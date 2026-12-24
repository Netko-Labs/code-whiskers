import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, or } from 'drizzle-orm'
import { isWordOnEveryCommit, type ReviewedPull } from '../../shared/review-state'
import { isCommit, isNamed, isReviewOfCommit } from './utils'

/**
 * The review whose verdict is still the last word on a commit. No other review of it was asked for
 * since, be it waiting, running or broken, nor a whole read of any commit: with a new base branch
 * the commits are the same and their diff another. Nor did a review of another commit finish since:
 * after a push back, what people decided meanwhile is only in that one.
 */
export const getStandingReview = async (
  { owner, repo, prNumber }: ReviewedPull,
  sha: string,
): Promise<Review | null> => {
  const [last] = await db
    .select()
    .from(reviewTable)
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
  return last?.status === 'completed' && isReviewOfCommit(last, sha) ? last : null
}

export const hasStandingVerdict = async (pull: ReviewedPull, sha: string): Promise<boolean> =>
  (await getStandingReview(pull, sha)) !== null
