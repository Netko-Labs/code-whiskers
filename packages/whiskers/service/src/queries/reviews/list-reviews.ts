import {
  findingTable,
  pullRequestTable,
  type ReviewListItem,
  reviewTable,
  type SeverityCounts,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { count, desc, eq, getTableColumns, inArray, type SQL, sql } from 'drizzle-orm'
import { isPullRequestOfReview } from '../../shared/review-state'

const countOf = (severity: keyof SeverityCounts) =>
  sql<number>`count(*) filter (where ${findingTable.severity} = ${severity})`.mapWith(Number)

// Between the worker and itself: what tells it whether a push has to be read. And what was answered
// since goes with the findings of one pull request, not with a list.
const {
  isAsked: _isAsked,
  readChange: _readChange,
  answered: _answered,
  ...shown
} = getTableColumns(reviewTable)

/**
 * Reviews, newest first, with how much each found and where its pull request stands.
 * Joined rather than correlated — drizzle renders a correlated subquery's columns
 * unqualified, so the inner table shadows the outer one and the count is always 0.
 */
export const listReviews = async (
  condition: SQL | undefined,
  limit: number,
): Promise<ReviewListItem[]> => {
  // Picked before the joins, which would otherwise count the findings of every review there is.
  const newest = db
    .select({ id: reviewTable.id })
    .from(reviewTable)
    .where(condition)
    .orderBy(desc(reviewTable.createdAt))
    .limit(limit)
  const rows = await db
    .select({
      review: shown,
      pullRequest: {
        state: pullRequestTable.state,
        isDraft: pullRequestTable.isDraft,
        closedAt: pullRequestTable.closedAt,
        mergedAt: pullRequestTable.mergedAt,
      },
      findingCount: count(findingTable.id),
      critical: countOf('critical'),
      high: countOf('high'),
      medium: countOf('medium'),
      low: countOf('low'),
    })
    .from(reviewTable)
    .leftJoin(findingTable, eq(findingTable.reviewId, reviewTable.id))
    .leftJoin(pullRequestTable, isPullRequestOfReview)
    .where(inArray(reviewTable.id, newest))
    .groupBy(reviewTable.id, pullRequestTable.id)
    .orderBy(desc(reviewTable.createdAt))

  return rows.map(({ review, pullRequest, findingCount, critical, high, medium, low }) => ({
    ...review,
    pullRequest,
    findingCount,
    findingsBySeverity: { critical, high, medium, low },
  }))
}
