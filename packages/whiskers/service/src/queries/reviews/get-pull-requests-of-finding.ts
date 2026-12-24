import { findingTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, max, sql } from 'drizzle-orm'
import { MAX_DECIDED_PULL_REQUESTS } from './constants'

/**
 * The numbers of the pull requests a decision about a finding can change: those that had it
 * first, then those with others in the same file, since a dismissal covers what is worded alike.
 */
export const getPullRequestsOfFinding = async (
  owner: string,
  repo: string,
  finding: { file: string; title: string },
): Promise<number[]> => {
  const isNamed = sql<boolean>`bool_or(${findingTable.title} = ${finding.title})`
  const rows = await db
    .select({ prNumber: reviewTable.prNumber })
    .from(findingTable)
    .innerJoin(reviewTable, eq(findingTable.reviewId, reviewTable.id))
    .where(
      and(
        eq(reviewTable.owner, owner),
        eq(reviewTable.repo, repo),
        eq(findingTable.file, finding.file),
      ),
    )
    .groupBy(reviewTable.prNumber)
    .orderBy(desc(isNamed), desc(max(reviewTable.createdAt)))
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
