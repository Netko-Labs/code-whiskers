import { createLogger } from '@code-whiskers/logger'
import { RequestError } from 'octokit'
import { setGithubProfile } from '../mutations'
import { octokitForUser } from './client'
import { couldNotAsk } from './github-unasked'
import { saveAndWelcome } from './save'
import { fetchGithubSnapshot } from './snapshot'
import type { SyncOptions, SyncResult } from './types'
import { fetchSnapshotViaWhiskers, isOauthAppRefusal } from './via-whiskers'

const logger = createLogger('studio-github-sync')

export async function syncGithubInstallations(
  userId: string,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const github = await octokitForUser(userId)
  if (!github) {
    return { organizations: 0, repositories: 0, waiting: [], skipped: 'no-github-account' }
  }

  const { octokit, accountId, profile } = github
  await setGithubProfile(userId, profile)
  const snapshot = await fetchGithubSnapshot(octokit, accountId).catch((error) => {
    if (!isOauthAppRefusal(error)) throw error instanceof RequestError ? couldNotAsk(error) : error
    logger.info({ userId }, 'sign-in token cannot list installations — asking the worker')
    return fetchSnapshotViaWhiskers(accountId, options)
  })
  const saved = await saveAndWelcome(userId, snapshot)
  logger.info({ userId, ...saved }, 'github sync complete')
  return saved
}
