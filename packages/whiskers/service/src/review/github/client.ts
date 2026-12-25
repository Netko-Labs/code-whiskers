import { StrictOctokit } from '@code-whiskers/octokit'
import { githubAppProblem, whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { App, type Octokit } from 'octokit'
import { noteAppSlug } from '../../shared/bot'
import { httpStatusOf } from '../../shared/errors'
import { INSTALLATION_CACHE_MS, RECONFIRMED_AFTER_MS } from './constants'
import { noteQuota } from './quota'
import type { FailedRequest, Installation, Repository, Signed } from './types'

const { appId, appPrivateKey, token } = whiskersEnvConfig.github
const githubApp =
  appId && appPrivateKey
    ? new App({ appId, privateKey: appPrivateKey, Octokit: StrictOctokit })
    : null
const patOctokit = new StrictOctokit({ auth: token })
/** Carries a refusal's status: trying again changes nothing until somebody sets what is missing. */
const refusal = (problem: string, status = 401) => Object.assign(new Error(problem), { status })

// Without an App or a token public repositories can be read, and the rest is just "Not Found".
if (!token) {
  patOctokit.hook.error('request', (error) => {
    const status = httpStatusOf(error) ?? 0
    const problem = githubAppProblem(whiskersEnvConfig.github)
    throw problem && status >= 400 && status < 500 ? refusal(problem, status) : error
  })
}

/** By repository, in lower case: GitHub does not mind how a name is spelled. */
const installations = new Map<string, Installation>()

const keyOf = ({ owner, repo }: Repository) => `${owner}/${repo}`.toLowerCase()
const isTokenRequest = (url: string | undefined) => url?.endsWith('/access_tokens') ?? false

/**
 * An App that was removed from an account and installed again has another installation there, and
 * GitHub knows nothing of the old one: neither its tokens, nor, once those run out, how to make one.
 * A 404 is mostly just that, so it is only asked about when the answer may have changed.
 */
function isMaybeStale({ confirmedAt }: Installation, error: unknown): boolean {
  const { status, request } = (error ?? {}) as FailedRequest
  if (status === 401) return true
  if (status !== 404) return false
  return isTokenRequest(request?.url) || Date.now() - confirmedAt > RECONFIRMED_AFTER_MS
}

/** Null when GitHub names the same installation as before and it still has a valid token. */
async function successorOf(
  app: App,
  repository: Repository,
  stale: Installation,
  status: number | undefined,
): Promise<Installation | null> {
  const key = keyOf(repository)
  if (installations.get(key) === stale) installations.delete(key)
  const found = await installationOf(app, repository)
  if (found.id !== stale.id) return found
  if (status !== 401) return null
  await found.octokit.auth({ type: 'installation', refresh: true })
  return found
}

/**
 * A renamed App writes under its new name at once; the installation is asked only once an hour.
 * `user` is whoever wrote what comes back, which for a pull request is a person.
 */
function noteSignature(method: string, written: unknown): void {
  if (method === 'GET') return
  const { app, user } = (written ?? {}) as Signed
  const name = app?.slug ?? (user?.type === 'Bot' ? user.login : undefined)
  if (name) noteAppSlug(name)
}

/** Repeats what a stale client could not do with the one that took its place, once. */
function healing(app: App, repository: Repository, installation: Installation): void {
  installation.octokit.hook.wrap('request', async (request, options) => {
    if (isTokenRequest(options.url)) return await request(options)
    try {
      const response = await request(options)
      noteQuota(repository.owner, response.headers)
      noteSignature(options.method, response.data)
      return response
    } catch (error) {
      const { status, response } = error as FailedRequest
      noteQuota(repository.owner, response?.headers)
      if (options.request?.isRepeated || !isMaybeStale(installation, error)) throw error
      const successor = await successorOf(app, repository, installation, status).catch(() => null)
      if (!successor) throw error
      const { hook: _, ...rest } = options.request ?? {}
      return await successor.octokit.request({ ...options, request: { ...rest, isRepeated: true } })
    }
  })
}

/** Null when it still has this name, or when the account it was under does not know it any more. */
async function nameToday(app: App, repository: Repository): Promise<Repository | null> {
  const accounts = await app.octokit.paginate('GET /app/installations', { per_page: 100 })
  const home = accounts.find(
    ({ account }) =>
      account &&
      'login' in account &&
      account.login.toLowerCase() === repository.owner.toLowerCase(),
  )
  if (!home) return null
  const octokit = await app.getInstallationOctokit(home.id)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}', repository)
  const today = { owner: data.owner.login, repo: data.name }
  return keyOf(today) === keyOf(repository) ? null : today
}

/**
 * GitHub answers for a repository under every name it ever had, except here: asked for the
 * installation by an old name, it finds none. `named` is the one it was found under.
 */
async function askInstallation(app: App, repository: Repository) {
  const ask = async (named: Repository) => {
    const { data } = await app.octokit.request('GET /repos/{owner}/{repo}/installation', named)
    return { data, named }
  }
  try {
    return await ask(repository)
  } catch (error) {
    if (httpStatusOf(error) !== 404) throw error
    const today = await nameToday(app, repository).catch(() => null)
    if (!today) throw error
    return await ask(today)
  }
}

async function installationOf(app: App, repository: Repository): Promise<Installation> {
  const key = keyOf(repository)
  const known = installations.get(key)
  if (known && Date.now() - known.confirmedAt < INSTALLATION_CACHE_MS) return known
  const problem = githubAppProblem(whiskersEnvConfig.github)
  if (problem) throw refusal(problem)
  const { data } = await askInstallation(app, repository)
  noteAppSlug(data.app_slug)
  const installation: Installation = {
    id: data.id,
    octokit: (await app.getInstallationOctokit(data.id)) as unknown as Octokit,
    events: new Set(data.events),
    confirmedAt: Date.now(),
  }
  healing(app, repository, installation)
  installations.set(key, installation)
  return installation
}

/**
 * App installation auth when GITHUB_APP_ID + key are configured (reviews post
 * as the app's bot identity); personal-token fallback otherwise (BYOK).
 */
export async function octokitFor(owner: string, repo: string): Promise<Octokit> {
  if (!githubApp) return patOctokit
  return (await installationOf(githubApp, { owner, repo })).octokit
}

/**
 * The installation that lets the App into this repository; null with a personal token. `isFresh`
 * asks GitHub again: an App that was installed anew has another one.
 */
export async function installationIdOf(
  owner: string,
  repo: string,
  isFresh = false,
): Promise<number | null> {
  if (!githubApp) return null
  const repository = { owner, repo }
  if (isFresh) installations.delete(keyOf(repository))
  return (await installationOf(githubApp, repository)).id
}

/** Whether GitHub said it sends the App this event for a repository; unknown counts as no. */
export function isSubscribed(repository: Repository, event: string): boolean {
  return installations.get(keyOf(repository))?.events.has(event) ?? false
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
  const { data: installation, named } = await askInstallation(githubApp, { owner, repo })
  const { data } = await githubApp.octokit.request(
    'POST /app/installations/{installation_id}/access_tokens',
    {
      installation_id: installation.id,
      repositories: [named.repo],
      permissions: { contents: 'read' },
    },
  )
  return data.token
}
