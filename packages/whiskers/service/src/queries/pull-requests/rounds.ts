import {
  LISTED_ROUNDS,
  type PullRequestRound,
  pullRequestTable,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, asc, eq, inArray, isNull, ne, or } from 'drizzle-orm'
import { isPullRequestOfReview } from '../../shared/review-state'
import { verdictOfReview } from './band'

/**
 * The last rounds of each pull request, oldest first, by its id. A docs-only pass is no round. A
 * push that brought nothing of the author's shares the number of the round before it, and is where
 * that round stands now. Reviews from before rounds had numbers are counted.
 */
export async function roundsOf(pullIds: string[]): Promise<Map<string, PullRequestRound[]>> {
  if (pullIds.length === 0) return new Map()
  const reviews = await db
    .select({
      pullId: pullRequestTable.id,
      reviewId: reviewTable.id,
      round: reviewTable.round,
      verdict: verdictOfReview,
    })
    .from(reviewTable)
    .innerJoin(pullRequestTable, isPullRequestOfReview)
    .where(
      and(
        inArray(pullRequestTable.id, pullIds),
        eq(reviewTable.status, 'completed'),
        or(isNull(reviewTable.diffScope), ne(reviewTable.diffScope, 'docs')),
      ),
    )
    .orderBy(asc(reviewTable.createdAt))
  return new Map(
    [...Map.groupBy(reviews, ({ pullId }) => pullId)].map(([pullId, own]) => {
      const rounds = new Map(
        own.map(({ reviewId, round, verdict }, index) => {
          const number = round ?? index + 1
          return [number, { reviewId, round: number, verdict }]
        }),
      )
      return [pullId, [...rounds.values()].slice(-LISTED_ROUNDS)]
    }),
  )
}
