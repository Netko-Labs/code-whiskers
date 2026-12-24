import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { App, Octokit } from 'octokit'
import { INSTALLATION_CACHE_MS } from '../constants'

const { appId, appPrivateKey, token } = whiskersEnvConfig.github
const githubApp = appId && appPrivateKey ? new App({ appId, privateKey: appPrivateKey }) : null
const patOctokit = new Octokit({ auth: token })
const installationCache = new Map<string, { octokit: Octokit; expiresAt: number }>()

/**
 * App installation auth when GITHUB_APP_ID + key are configured (reviews post
 * as the app's bot identity); personal-token fallback otherwise (BYOK).
 */
export async function octokitFor(owner: string, repo: string): Promise<Octokit> {
  if (!githubApp) return patOctokit
  const key = `${owner}/${repo}`
  const cached = installationCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.octokit
  const { data } = await githubApp.octokit.request('GET /repos/{owner}/{repo}/installation', {
    owner,
    repo,
  })
  const installed = (await githubApp.getInstallationOctokit(data.id)) as unknown as Octokit
  installationCache.set(key, {
    octokit: installed,
    expiresAt: Date.now() + INSTALLATION_CACHE_MS,
  })
  return installed
}

/**
 * A token that can only read this one repository; without an App, the operator's own. No agent gets
 * it: `git fetch` takes it through its environment, and the checkout keeps no `.git`.
 */
export async function readToken(owner: string, repo: string): Promise<string> {
  if (!githubApp) {
    if (!token) throw new Error('no GitHub credentials able to read the repository')
    return token
  }
  const { data: installation } = await githubApp.octokit.request(
    'GET /repos/{owner}/{repo}/installation',
    { owner, repo },
  )
  const { data } = await githubApp.octokit.request(
    'POST /app/installations/{installation_id}/access_tokens',
    { installation_id: installation.id, repositories: [repo], permissions: { contents: 'read' } },
  )
  return data.token
}
