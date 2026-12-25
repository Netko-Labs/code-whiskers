import { repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { isInstallationMember } from '../../queries/github'
import { realtimeBus } from '../../realtime'

/** The sync never touches these settings, so a pause or an agent-merge choice survives every re-sync. */
export const setRepositoryWatched = async (
  userId: string,
  id: number,
  patch: {
    isWatched?: boolean
    isAgentMergeAllowed?: boolean
    isDocsOnlySkipped?: boolean
    docsPaths?: string[]
  },
): Promise<boolean> => {
  const [row] = await db.select().from(repository).where(eq(repository.id, id)).limit(1)
  if (!row || !(await isInstallationMember(userId, row.installationId))) return false
  await db.update(repository).set(patch).where(eq(repository.id, id))
  realtimeBus.publish(['repositories'])
  return true
}
