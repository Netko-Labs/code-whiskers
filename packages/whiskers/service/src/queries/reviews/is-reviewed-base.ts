import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, sql } from 'drizzle-orm'
import { isPullRequestOfReview, isSameBase, type ReviewedPull } from '../../shared/review-state'
import { isCommit, isPullNamed } from './utils'

/**
 * Whether what we said on a commit is about the branch its pull request goes into, as far as we know
 * one. Asked with GitHub's word as of now, which may be ahead of the webhook that has it read again.
 */
export const isReviewedBase = async (
  pull: ReviewedPull,
  sha: string,
  baseRef: string,
): Promise<boolean> => {
  const [known] = await db
    .select({ ofReview: reviewTable.baseRef, ofPull: pullRequestTable.baseRef })
    .from(pullRequestTable)
    .leftJoin(reviewTable, and(isPullRequestOfReview, isCommit(reviewTable.headSha, sha)))
    .where(isPullNamed(pull))
    .orderBy(desc(pullRequestTable.updatedAt), sql`${reviewTable.createdAt} desc nulls last`)
    .limit(1)
  return isSameBase(known?.ofReview ?? known?.ofPull, baseRef)
}
