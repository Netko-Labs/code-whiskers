import { pullRequestTable, type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, count, desc, eq, inArray } from 'drizzle-orm'
import type { ReviewedPull } from '../../shared/review-state'
import type { NewestAttempt } from './types'
import { isPullNamed, isReviewNamed } from './utils'

export const getNewestAttempt = async (
  owner: string,
  repo: string,
  prNumber: number,
): Promise<NewestAttempt> => {
  const asked = { owner, repo, prNumber }
  const [[attempt], [pull]] = await Promise.all([
    db
      .select()
      .from(reviewTable)
      .where(isReviewNamed(asked))
      .orderBy(desc(reviewTable.createdAt))
      .limit(1),
    db
      .select()
      .from(pullRequestTable)
      .where(isPullNamed(asked))
      .orderBy(desc(pullRequestTable.updatedAt))
      .limit(1),
  ])
  return { attempt: attempt ?? null, pull: pull ?? null }
}

/** How often a commit was reviewed with one of these ends. */
export const countReviewsOf = async (
  pull: ReviewedPull,
  headSha: string,
  ends: Review['status'][],
): Promise<number> => {
  const [row] = await db
    .select({ reviews: count() })
    .from(reviewTable)
    .where(
      and(isReviewNamed(pull), eq(reviewTable.headSha, headSha), inArray(reviewTable.status, ends)),
    )
  return row?.reviews ?? 0
}
