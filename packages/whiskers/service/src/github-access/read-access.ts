import { createLogger } from '@code-whiskers/logger'
import type { Octokit } from 'octokit'
import { httpStatusOf } from '../shared/errors'
import { mapWithConcurrency } from '../shared/llm'
import { PERMISSION_CONCURRENCY } from './constants'
import { reachOf } from './reach'
import type {
  AccessRepository,
  AccessSnapshot,
  Installation,
  InstallationReading,
  InstallationSource,
  InstalledRepository,
} from './types'

const logger = createLogger('whiskers-github-access')

/** The login an account goes by today; null once the account is gone. */
async function loginOf(octokit: Octokit, accountId: number): Promise<string | null> {
  try {
    const { data } = await octokit.request('GET /user/{account_id}', { account_id: accountId })
    return data.login
  } catch (error) {
    if (httpStatusOf(error) === 404) return null
    throw error
  }
}

/** Null when GitHub would not say: suspended, rate limited, down. */
async function readInstallation(
  octokitFor: InstallationSource['octokitFor'],
  installation: Installation,
  memberId: number | null,
): Promise<InstallationReading | null> {
  if (installation.suspended_at) return null
  try {
    const octokit = await octokitFor(installation.id)
    const installed = await octokit.paginate('GET /installation/repositories', { per_page: 100 })
    if (memberId === null) return { installed, reached: installed, isComplete: true }

    const login = await loginOf(octokit, memberId)
    if (login === null) return { installed, reached: [], isComplete: true }
    const reaches = await mapWithConcurrency(
      installed,
      (repo) => reachOf(octokit, repo, login),
      PERMISSION_CONCURRENCY,
    )
    return {
      installed,
      reached: installed.filter((_, index) => reaches[index] === 'reached'),
      isComplete: !reaches.includes('unknown'),
    }
  } catch (error) {
    logger.warn({ installationId: installation.id, err: error }, 'installation unread')
    return null
  }
}

const toAccessRepository = (
  repo: InstalledRepository,
  installationId: number,
): AccessRepository => ({
  id: Number(repo.id),
  installationId,
  owner: repo.owner.login,
  name: repo.name,
  isPrivate: repo.private,
  language: repo.language ?? null,
  defaultBranch: repo.default_branch ?? null,
  pushedAt: repo.pushed_at ?? null,
})

/**
 * What a GitHub account can see across the App's installations. A personal installation belongs
 * to its owner; an organization's belongs to whoever reaches at least one of its repositories.
 */
export async function readAccess(
  accountId: number,
  source: InstallationSource,
): Promise<AccessSnapshot> {
  const snapshot: AccessSnapshot = {
    organizations: [],
    repositories: [],
    installed: [],
    unreadInstallationIds: [],
    isComplete: true,
  }

  for (const installation of await source.installations()) {
    const owner = installation.account
    if (!owner || !('login' in owner)) continue
    const isPersonal = owner.type !== 'Organization'
    if (isPersonal && owner.id !== accountId) continue

    const reading = await readInstallation(
      source.octokitFor,
      installation,
      isPersonal ? null : accountId,
    )
    const isMember = isPersonal || (reading !== null && reading.reached.length > 0)
    if (!reading?.isComplete) snapshot.isComplete = false
    if (!reading || (!isMember && !reading.isComplete)) {
      snapshot.unreadInstallationIds.push(installation.id)
      continue
    }
    if (!isMember) continue

    snapshot.installed.push({
      installationId: installation.id,
      repositoryIds: reading.installed.map((repo) => Number(repo.id)),
    })
    snapshot.organizations.push({
      installationId: installation.id,
      accountId: owner.id,
      login: owner.login,
      name: 'name' in owner ? (owner.name ?? null) : null,
      avatarUrl: owner.avatar_url ?? null,
      accountType: isPersonal ? 'User' : 'Organization',
    })
    snapshot.repositories.push(
      ...reading.reached.map((repo) => toAccessRepository(repo, installation.id)),
    )
  }
  return snapshot
}
