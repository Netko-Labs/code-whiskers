import { StrictOctokit } from '@code-whiskers/octokit'
import { githubAppProblem, whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { App } from 'octokit'
import { noteAppCall } from './problems'
import { readAccess } from './read-access'
import { recallAccess, rememberAccess } from './recent'
import type { AccessSnapshot } from './types'

const { github } = whiskersEnvConfig
const app = githubAppProblem(github)
  ? null
  : new App({ appId: github.appId, privateKey: github.appPrivateKey, Octokit: StrictOctokit })
const running = new Map<number, Promise<AccessSnapshot>>()

app?.octokit.hook.wrap('request', async (request, options) => {
  try {
    const answer = await request(options)
    noteAppCall()
    return answer
  } catch (error) {
    noteAppCall(error)
    throw error
  }
})

export const hasGithubApp = (): boolean => app !== null

/** Signed in as the App itself rather than as one of its installations. */
export const githubAppOctokit = (): App['octokit'] | null => app?.octokit ?? null

async function askGithub(app: App, accountId: number): Promise<AccessSnapshot> {
  let asked = 0
  const value = await readAccess(accountId, {
    installations: () => app.octokit.paginate('GET /app/installations', { per_page: 100 }),
    octokitFor: (installationId) => {
      asked += 1
      return app.getInstallationOctokit(installationId)
    },
  })
  rememberAccess(accountId, { value, installationsAsked: asked })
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
  const known = recallAccess(accountId, isFresh)
  if (known) return known

  const answer =
    running.get(accountId) ??
    askGithub(app, accountId).finally(() => {
      running.delete(accountId)
    })
  running.set(accountId, answer)
  return answer
}
