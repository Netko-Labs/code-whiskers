import type { Octokit } from 'octokit'
import { httpStatusOf } from '../shared/errors'
import type { InstalledRepository, Reach } from './types'

/**
 * Whether this login reaches a repository in its own right. GitHub answers `read` for every
 * account there is on a public repository, so there only a collaborator counts, which takes in
 * team members, owners and the organization's base permission. A failed call is no answer.
 */
export async function reachOf(
  octokit: Octokit,
  repo: InstalledRepository,
  login: string,
): Promise<Reach> {
  const target = { owner: repo.owner.login, repo: repo.name, username: login }
  try {
    const { data } = await octokit.request(
      'GET /repos/{owner}/{repo}/collaborators/{username}/permission',
      target,
    )
    if (data.permission === 'none') return 'none'
    if (repo.private || data.permission !== 'read') return 'reached'
    await octokit.request('GET /repos/{owner}/{repo}/collaborators/{username}', target)
    return 'reached'
  } catch (error) {
    return httpStatusOf(error) === 404 ? 'none' : 'unknown'
  }
}
