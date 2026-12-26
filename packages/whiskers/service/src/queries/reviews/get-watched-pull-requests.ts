import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, gt, isNull, or, sql } from 'drizzle-orm'
import { isPullRequestNamedLikeReview } from '../../shared/review-state'
import type { WatchedPullRequest } from './types'

/**
 * Where a reaction to a finding, or a resolved conversation, can matter: pull requests reviewed since
 * `reviewedSince` that are open or closed after `closedSince`. The last one reviewed comes first.
 */
export const getWatchedPullRequests = async (
  reviewedSince: Date,
  closedSince: Date,
): Promise<WatchedPullRequest[]> => {
  const saidSomethingAt = sql`max(coalesce(${reviewTable.completedAt}, ${reviewTable.createdAt}))`
  return await db
    .select({
      owner: reviewTable.owner,
      repo: reviewTable.repo,
      prNumber: reviewTable.prNumber,
      isOpen: sql<boolean>`coalesce(${pullRequestTable.state} = 'open', true)`,
      reviewedAt: saidSomethingAt.mapWith(reviewTable.createdAt),
    })
    .from(reviewTable)
    .leftJoin(pullRequestTable, isPullRequestNamedLikeReview)
    .where(
      and(
        gt(reviewTable.createdAt, reviewedSince),
        or(
          isNull(pullRequestTable.id),
          eq(pullRequestTable.state, 'open'),
          gt(pullRequestTable.closedAt, closedSince),
        ),
      ),
    )
    .groupBy(reviewTable.owner, reviewTable.repo, reviewTable.prNumber, pullRequestTable.state)
    .orderBy(desc(saidSomethingAt))
}
