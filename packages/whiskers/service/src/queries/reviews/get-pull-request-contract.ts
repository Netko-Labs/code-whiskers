import { type ReviewContract, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, eq, isNull, lt, max, ne, or, sql } from 'drizzle-orm'
import { dismissedAmong } from '../../review/dismissed'
import { contractOfReview, rowsOf } from '../../review/loop'
import { getLoopHistory } from './get-loop-history'

/** What the latest completed review of a PR asks of whoever is fixing it. */
export const getPullRequestContract = async (
  owner: string,
  repo: string,
  prNumber: number,
): Promise<ReviewContract | undefined> => {
  const history = await getLoopHistory(owner, repo, prNumber)
  const review = history.reviews.at(-1)
  if (!review) return undefined
  const isDismissed = await dismissedAmong(`${owner}/${repo}`, history.findings)
  return contractOfReview(
    review,
    rowsOf(history, review.id).filter((row) => !isDismissed(row)),
  )
}

/**
 * One more than the last completed round before `before`. Failed attempts and docs-only pushes are no
 * rounds, and a push with nothing to review repeats one. Reviews without a round are counted.
 */
export const getReviewRound = async (
  owner: string,
  repo: string,
  prNumber: number,
  before = new Date(),
): Promise<number> => {
  const [row] = await db
    .select({ last: sql<number>`coalesce(${max(reviewTable.round)}, ${count()})`.mapWith(Number) })
    .from(reviewTable)
    .where(
      and(
        eq(reviewTable.owner, owner),
        eq(reviewTable.repo, repo),
        eq(reviewTable.prNumber, prNumber),
        eq(reviewTable.status, 'completed'),
        lt(reviewTable.createdAt, before),
        or(isNull(reviewTable.diffScope), ne(reviewTable.diffScope, 'docs')),
      ),
    )
  return (row?.last ?? 0) + 1
}
