import { getWatchedPullRequests } from '../../src/queries'
import type { ThreadWatch } from '../../src/reactions'
import { scanAccount } from '../../src/reactions/loop'
import { REF } from './pull-request'

/** One pass of the reaction loop over every pull request there is. */
export async function scan(watch?: ThreadWatch): Promise<void> {
  const everything = new Date(0)
  const pulls = await getWatchedPullRequests(everything, everything)
  await scanAccount(REF.owner, pulls, { watch })
}
