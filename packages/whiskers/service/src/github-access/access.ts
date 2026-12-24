import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { App } from 'octokit'
import { ACCESS_CACHE_MS } from './constants'
import { readAccess } from './read-access'
import type { AccessSnapshot } from './types'
import { maxAgeOf } from './utils'

const { appId, appPrivateKey } = whiskersEnvConfig.github
const app = appId && appPrivateKey ? new App({ appId, privateKey: appPrivateKey }) : null
const recent = new Map<number, { at: number; value: AccessSnapshot }>()
const running = new Map<number, Promise<AccessSnapshot>>()

export const hasGithubApp = (): boolean => app !== null

async function askGithub(app: App, accountId: number): Promise<AccessSnapshot> {
  let asked = 0
  const value = await readAccess(accountId, {
    installations: () => app.octokit.paginate('GET /app/installations', { per_page: 100 }),
    octokitFor: (installationId) => {
      asked += 1
      return app.getInstallationOctokit(installationId)
    },
  })
  const now = Date.now()
  for (const [id, { at }] of recent) if (now - at > ACCESS_CACHE_MS) recent.delete(id)
  // Before anyone installs the App there was nothing to ask, so there is nothing to spare.
  if (asked > 0) recent.set(accountId, { at: now, value })
  return value
}

/**
 * What a GitHub account can reach through this App, answered with the App's own credentials, for
 * sign-ins whose token cannot list installations (an OAuth App rather than the GitHub App's own
 * OAuth) and for people who are not here to ask.
 */
export async function githubAccessFor(
  accountId: number,
  { isFresh = false }: { isFresh?: boolean } = {},
): Promise<AccessSnapshot | null> {
  if (!app) return null
  const hit = recent.get(accountId)
  if (hit && Date.now() - hit.at < maxAgeOf(hit.value, isFresh)) return hit.value

  const answer =
    running.get(accountId) ??
    askGithub(app, accountId).finally(() => {
      running.delete(accountId)
    })
  running.set(accountId, answer)
  return answer
}
