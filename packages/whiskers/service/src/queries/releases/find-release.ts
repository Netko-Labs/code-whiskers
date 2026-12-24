import { projectTable, type ReleaseDetailQuery, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq } from 'drizzle-orm'
import type { ReleaseWithProject } from './types'

export async function findRelease({
  projectId,
  version,
}: ReleaseDetailQuery): Promise<ReleaseWithProject | undefined> {
  const [row] = await db
    .select({ release: releaseTable, projectRepository: projectTable.repository })
    .from(releaseTable)
    .innerJoin(projectTable, eq(projectTable.id, releaseTable.projectId))
    .where(and(eq(releaseTable.projectId, projectId), eq(releaseTable.version, version)))
    .limit(1)
  return row
}
