import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { App } from 'octokit'
import { ACCESS_CACHE_MS } from './constants'
import { readAccess } from './read-access'
import type { AccessSnapshot } from './types'
import { isSettled } from './utils'

const { appId, appPrivateKey } = whiskersEnvConfig.github
const app = appId && appPrivateKey ? new App({ appId, privateKey: appPrivateKey }) : null
const cache = new Map<string, { at: number; value: AccessSnapshot }>()

export const hasGithubApp = (): boolean => app !== null

/**
 * What a GitHub user can reach through this App, answered with the App's own credentials, for
 * sign-ins whose token cannot list installations (an OAuth App rather than the GitHub App's own
 * OAuth). `isFresh` skips the cache: a person asked, having just changed something on GitHub.
 */
export async function githubAccessFor(
  login: string,
  { isFresh = false }: { isFresh?: boolean } = {},
): Promise<AccessSnapshot | null> {
  if (!app) return null
  const key = login.toLowerCase()
  const hit = cache.get(key)
  if (!isFresh && hit && Date.now() - hit.at < ACCESS_CACHE_MS) return hit.value

  const value = await readAccess(login, {
    installations: () => app.octokit.paginate('GET /app/installations', { per_page: 100 }),
    octokitFor: (installationId) => app.getInstallationOctokit(installationId),
  })
  if (isSettled(value)) cache.set(key, { at: Date.now(), value })
  else cache.delete(key)
  return value
}
