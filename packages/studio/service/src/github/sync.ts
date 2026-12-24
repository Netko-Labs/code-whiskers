import { createLogger } from '@code-whiskers/logger'
import { setGithubProfile } from '../mutations'
import { octokitForUser } from './client'
import { saveAndWelcome } from './save'
import { fetchGithubSnapshot } from './snapshot'
import type { SyncOptions, SyncResult } from './types'
import { fetchSnapshotViaWhiskers, isOauthAppRefusal } from './via-whiskers'

const logger = createLogger('studio-github-sync')

export async function syncGithubInstallations(
  userId: string,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const octokit = await octokitForUser(userId)
  if (!octokit) {
    return { organizations: 0, repositories: 0, waiting: [], skipped: 'no-github-account' }
  }

  const { data: me } = await octokit.request('GET /user')
  await setGithubProfile(userId, { login: me.login, name: me.name, avatarUrl: me.avatar_url })
  const accountId = Number(me.id)
  const snapshot = await fetchGithubSnapshot(octokit, accountId).catch((error) => {
    if (!isOauthAppRefusal(error)) throw error
    logger.info({ userId }, 'sign-in token cannot list installations — asking the worker')
    return fetchSnapshotViaWhiskers(accountId, options)
  })
  const saved = await saveAndWelcome(userId, snapshot)
  logger.info({ userId, ...saved }, 'github sync complete')
  return saved
}
