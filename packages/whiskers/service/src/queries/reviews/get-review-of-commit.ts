import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, or } from 'drizzle-orm'
import type { RepositoryName } from '../../shared/review-state'

/**
 * The newest review of a commit, wherever the repository has been renamed to since; of one pull
 * request, where it is known which.
 */
export const getReviewOfCommit = async (
  repository: RepositoryName & { id: number },
  headSha: string,
  prNumber?: number,
): Promise<Review | undefined> => {
  const [review] = await db
    .select()
    .from(reviewTable)
    .where(
      and(
        eq(reviewTable.headSha, headSha),
        prNumber ? eq(reviewTable.prNumber, prNumber) : undefined,
        or(
          eq(reviewTable.repositoryId, repository.id),
          and(eq(reviewTable.owner, repository.owner), eq(reviewTable.repo, repository.repo)),
        ),
      ),
    )
    .orderBy(desc(reviewTable.createdAt))
    .limit(1)
  return review
}
