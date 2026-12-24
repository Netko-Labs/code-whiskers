import { type Release, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, desc, eq, lt, ne } from 'drizzle-orm'
import { PREVIOUS_RELEASE_LOOKBACK } from './constants'
import { commitTargetOf } from './utils'

const isSameRepository = (a: string | null, b: string) => a?.toLowerCase() === b.toLowerCase()

/** The sha the range starts from: the newest earlier release of the same repository that has one. */
export async function previousShaOf(
  release: Release,
  repository: string,
  projectRepository: string | null,
): Promise<string | null> {
  const earlier = await db
    .select()
    .from(releaseTable)
    .where(
      and(
        eq(releaseTable.projectId, release.projectId),
        ne(releaseTable.id, release.id),
        lt(releaseTable.firstSeen, release.firstSeen),
      ),
    )
    .orderBy(desc(releaseTable.firstSeen))
    .limit(PREVIOUS_RELEASE_LOOKBACK)
  for (const candidate of earlier) {
    const target = commitTargetOf(candidate, projectRepository)
    if (target.sha && isSameRepository(target.repository, repository)) return target.sha
  }
  return null
}
