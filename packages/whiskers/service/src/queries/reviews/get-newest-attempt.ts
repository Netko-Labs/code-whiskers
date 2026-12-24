import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, desc, eq } from 'drizzle-orm'
import type { NewestAttempt } from './types'
import { isNamed } from './utils'

export const getNewestAttempt = async (
  owner: string,
  repo: string,
  prNumber: number,
): Promise<NewestAttempt> => {
  const [[attempt], [pull]] = await Promise.all([
    db
      .select()
      .from(reviewTable)
      .where(
        and(
          isNamed(reviewTable.owner, owner),
          isNamed(reviewTable.repo, repo),
          eq(reviewTable.prNumber, prNumber),
        ),
      )
      .orderBy(desc(reviewTable.createdAt))
      .limit(1),
    db
      .select()
      .from(pullRequestTable)
      .where(
        and(
          isNamed(pullRequestTable.owner, owner),
          isNamed(pullRequestTable.repo, repo),
          eq(pullRequestTable.number, prNumber),
        ),
      )
      .orderBy(desc(pullRequestTable.updatedAt))
      .limit(1),
  ])
  return { attempt: attempt ?? null, pull: pull ?? null }
}

export const countFailedReviews = async (
  owner: string,
  repo: string,
  prNumber: number,
  headSha: string,
): Promise<number> => {
  const [row] = await db
    .select({ failed: count() })
    .from(reviewTable)
    .where(
      and(
        isNamed(reviewTable.owner, owner),
        isNamed(reviewTable.repo, repo),
        eq(reviewTable.prNumber, prNumber),
        eq(reviewTable.headSha, headSha),
        eq(reviewTable.status, 'failed'),
      ),
    )
  return row?.failed ?? 0
}
