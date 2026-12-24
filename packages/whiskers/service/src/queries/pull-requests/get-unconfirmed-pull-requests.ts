import { type PullRequest, pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, isNull, lt, notInArray, or, sql } from 'drizzle-orm'

/**
 * Pull requests whose state is a guess, and open ones GitHub has said nothing about since
 * `silentSince`. What people see as open comes first; then the guesses, the recently active ahead of
 * the forgotten.
 */
export const getUnconfirmedPullRequests = async (
  silentSince: Date,
  exceptIds: string[],
  limit: number,
): Promise<PullRequest[]> =>
  await db
    .select()
    .from(pullRequestTable)
    .where(
      and(
        or(
          isNull(pullRequestTable.syncedAt),
          and(eq(pullRequestTable.state, 'open'), lt(pullRequestTable.syncedAt, silentSince)),
        ),
        notInArray(pullRequestTable.id, exceptIds),
      ),
    )
    .orderBy(
      desc(eq(pullRequestTable.state, 'open')),
      sql`${pullRequestTable.syncedAt} asc nulls first`,
      desc(pullRequestTable.updatedAt),
    )
    .limit(limit)
