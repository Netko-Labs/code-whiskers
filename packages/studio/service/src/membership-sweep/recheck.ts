import { createLogger } from '@code-whiskers/logger'
import { fetchSnapshotViaWhiskers } from '../github/via-whiskers'
import { saveGithubSnapshot } from '../mutations'
import { getStaleMembers } from '../queries'
import { MEMBERSHIP_MAX_AGE_MS } from './constants'

const logger = createLogger('studio-membership-sweep')

/**
 * Asks GitHub again about everyone it has not vouched for in a day. Opening the console does the
 * same for oneself, so this is for people who no longer do: their API keys work off the same row.
 */
export async function recheckStaleMembers(): Promise<number> {
  const members = await getStaleMembers(new Date(Date.now() - MEMBERSHIP_MAX_AGE_MS))
  let checked = 0
  for (const member of members) {
    try {
      await saveGithubSnapshot(
        member.userId,
        await fetchSnapshotViaWhiskers(Number(member.githubAccountId)),
      )
      checked += 1
    } catch (error) {
      logger.warn({ userId: member.userId, err: String(error) }, 'membership not re-checked')
    }
  }
  return checked
}
