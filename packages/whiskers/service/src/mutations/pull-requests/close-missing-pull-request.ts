import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { announce } from '../../realtime'

/**
 * GitHub no longer shows it to us: deleted, or the App left the repository. That it is closed is a
 * guess, so whatever GitHub says of it later is news.
 */
export const closeMissingPullRequest = async (id: string): Promise<void> => {
  await db
    .update(pullRequestTable)
    .set({ state: 'closed', syncedAt: null })
    .where(eq(pullRequestTable.id, id))
  announce('reviews')
}
