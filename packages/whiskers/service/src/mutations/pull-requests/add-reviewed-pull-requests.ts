import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { desc, isNull } from 'drizzle-orm'
import { announce } from '../../realtime'
import { isPullRequestNamedLikeReview, lockReviewState } from '../../shared/review-state'

/**
 * Adds a row for every pull request that has reviews and no row. Migration 0013 did so once, but the
 * release before it still reviews while this one starts, and again after a rollback.
 */
export const addReviewedPullRequests = async (): Promise<void> => {
  const missing = await db.transaction(async (tx) => {
    await lockReviewState(tx)
    const pulls = await tx
      .selectDistinctOn([reviewTable.owner, reviewTable.repo, reviewTable.prNumber], {
        owner: reviewTable.owner,
        repo: reviewTable.repo,
        number: reviewTable.prNumber,
        title: reviewTable.title,
        author: reviewTable.author,
        headRef: reviewTable.headRef,
        headSha: reviewTable.headSha,
        updatedAt: reviewTable.createdAt,
      })
      .from(reviewTable)
      .leftJoin(pullRequestTable, isPullRequestNamedLikeReview)
      .where(isNull(pullRequestTable.id))
      .orderBy(
        reviewTable.owner,
        reviewTable.repo,
        reviewTable.prNumber,
        desc(reviewTable.createdAt),
      )
    if (pulls.length > 0) await tx.insert(pullRequestTable).values(pulls)
    return pulls
  })
  if (missing.length > 0) announce('reviews')
}
