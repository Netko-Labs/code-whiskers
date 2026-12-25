import { alertFiring } from '@code-whiskers/studio-domain'
import { type SQL, sql } from 'drizzle-orm'
import type { Transaction } from '../mutations'

const pullsOf = (repository: string) => `https://github.com/${repository}/pull/`

/** An alert about a review names no project, but opens its pull request on GitHub. */
export const isAboutPullOf = (repository: string): SQL =>
  sql`starts_with(lower(${alertFiring.url}), ${pullsOf(repository).toLowerCase()})`

/** Where the alerts of a repository lead goes along with its name. Their words stay as sent. */
export async function moveAlerts(tx: Transaction, from: string, to: string): Promise<void> {
  const numberAt = pullsOf(from).length + 1
  await tx
    .update(alertFiring)
    .set({ url: sql`${pullsOf(to)} || substr(${alertFiring.url}, ${numberAt})` })
    .where(isAboutPullOf(from))
}
