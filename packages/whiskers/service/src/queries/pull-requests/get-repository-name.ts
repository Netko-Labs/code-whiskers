import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import type { RepositoryName } from '../../shared/review-state'

/** The name all our rows have a repository under: GitHub's own, until it is renamed. */
export const getRepositoryName = async (
  repositoryId: number,
): Promise<RepositoryName | undefined> => {
  const [known] = await db
    .select({ owner: pullRequestTable.owner, repo: pullRequestTable.repo })
    .from(pullRequestTable)
    .where(eq(pullRequestTable.repositoryId, repositoryId))
    .limit(1)
  return known
}
