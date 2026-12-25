import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, isNotNull } from 'drizzle-orm'

/**
 * GitHub's id of a repository, as its webhooks gave it; none for one they never spoke of. Where two
 * had the name, it is of the one they spoke of last.
 */
export async function repositoryIdOf(slug: string): Promise<number | undefined> {
  const [owner = '', repo = ''] = slug.split('/')
  const [row] = await db
    .select({ id: pullRequestTable.repositoryId })
    .from(pullRequestTable)
    .where(
      and(
        eq(pullRequestTable.owner, owner),
        eq(pullRequestTable.repo, repo),
        isNotNull(pullRequestTable.repositoryId),
      ),
    )
    .orderBy(desc(pullRequestTable.updatedAt))
    .limit(1)
  return row?.id ?? undefined
}
