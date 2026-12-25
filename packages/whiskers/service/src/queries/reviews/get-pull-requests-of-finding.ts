import { findingTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, isNotNull, max, or, sql } from 'drizzle-orm'
import { unwrappedJsonb } from '../../shared/jsonb'
import { MAX_DECIDED_PULL_REQUESTS } from './constants'

const hasAnswered = (like: { file: string; title?: string }) =>
  sql<boolean>`${unwrappedJsonb(reviewTable.answered)} @> ${JSON.stringify([like])}::text::jsonb`

/**
 * The numbers of the pull requests a decision about a finding can change: those that had it
 * first, then those with others in the same file, since a dismissal covers what is worded alike.
 */
export const getPullRequestsOfFinding = async (
  owner: string,
  repo: string,
  { file, title }: { file: string; title: string },
): Promise<number[]> => {
  const isNamed = sql`${findingTable.title} = ${title} or ${hasAnswered({ file, title })}`
  const rows = await db
    .select({ prNumber: reviewTable.prNumber })
    .from(reviewTable)
    .leftJoin(
      findingTable,
      and(eq(findingTable.reviewId, reviewTable.id), eq(findingTable.file, file)),
    )
    .where(
      and(
        eq(reviewTable.owner, owner),
        eq(reviewTable.repo, repo),
        or(isNotNull(findingTable.id), hasAnswered({ file })),
      ),
    )
    .groupBy(reviewTable.prNumber)
    .orderBy(desc(sql`coalesce(bool_or(${isNamed}), false)`), desc(max(reviewTable.createdAt)))
    .limit(MAX_DECIDED_PULL_REQUESTS)
  return rows.map(({ prNumber }) => prNumber)
}

/** The numbers of the repository's pull requests, the latest reviewed first. */
export const getReviewedPullRequests = async (owner: string, repo: string): Promise<number[]> => {
  const rows = await db
    .select({ prNumber: reviewTable.prNumber })
    .from(reviewTable)
    .where(and(eq(reviewTable.owner, owner), eq(reviewTable.repo, repo)))
    .groupBy(reviewTable.prNumber)
    .orderBy(desc(max(reviewTable.createdAt)))
    .limit(MAX_DECIDED_PULL_REQUESTS)
  return rows.map(({ prNumber }) => prNumber)
}
