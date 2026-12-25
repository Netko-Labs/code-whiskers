import { pullRequestTable, type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, desc, eq, inArray } from 'drizzle-orm'
import type { ReviewedPull } from '../../shared/review-state'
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

/** How often a commit was reviewed with one of these ends. */
export const countReviewsOf = async (
  { owner, repo, prNumber }: ReviewedPull,
  headSha: string,
  ends: Review['status'][],
): Promise<number> => {
  const [row] = await db
    .select({ reviews: count() })
    .from(reviewTable)
    .where(
      and(
        isNamed(reviewTable.owner, owner),
        isNamed(reviewTable.repo, repo),
        eq(reviewTable.prNumber, prNumber),
        eq(reviewTable.headSha, headSha),
        inArray(reviewTable.status, ends),
      ),
    )
  return row?.reviews ?? 0
}
