import { isTransient } from '../retry'
import type { HttpFailure } from '../types'
import { octokitFor } from './client'
import {
  INSIDER_ASSOCIATIONS,
  PERMISSION_CACHE_CAP,
  PERMISSION_TTL_MS,
  WRITE_PERMISSIONS,
} from './constants'
import { isQuotaSpent } from './quota'
import type { AskInsider, CachedPermission, GithubActor, Repository } from './types'

const permissions = new Map<string, CachedPermission>()

async function canWrite({ owner, repo }: Repository, login: string): Promise<boolean> {
  const key = `${owner}/${repo}:${login}`.toLowerCase()
  const known = permissions.get(key)
  if (known && Date.now() - known.at < PERMISSION_TTL_MS) return known.canWrite
  try {
    const octokit = await octokitFor(owner, repo)
    const { data } = await octokit.request(
      'GET /repos/{owner}/{repo}/collaborators/{username}/permission',
      { owner, repo, username: login },
    )
    return remember(key, WRITE_PERMISSIONS.has(data.permission))
  } catch (error) {
    if ((error as HttpFailure | null)?.status === 404) return remember(key, false)
    if (isTransient(error) || isQuotaSpent(error)) throw error
    return false
  }
}

function remember(key: string, canWrite: boolean): boolean {
  if (permissions.size >= PERMISSION_CACHE_CAP) permissions.clear()
  permissions.set(key, { canWrite, at: Date.now() })
  return canWrite
}

/**
 * Who may settle a finding or command the reviewer. GitHub calls private members of an organization
 * CONTRIBUTOR or NONE, and says nothing of who reacted or resolved: there, write access decides.
 * Throws while GitHub does not answer that.
 */
export const askInsider: AskInsider = async (ref, actor) => {
  if (!actor.login || actor.isBot || /\[bot\]$/i.test(actor.login)) return false
  if (actor.association && INSIDER_ASSOCIATIONS.has(actor.association)) return true
  return await canWrite(ref, actor.login)
}

/** The same for what is read over and over: no answer means no for now. */
export const isInsider: AskInsider = (ref, actor) => askInsider(ref, actor).catch(() => false)

/** Their logins, lower case. One comment that GitHub vouches for speaks for the same person's reactions. */
export async function insidersAmong(
  ref: Repository,
  actors: GithubActor[],
  ask: AskInsider,
): Promise<ReadonlySet<string>> {
  const people = new Map<string, GithubActor>()
  for (const actor of actors) {
    const login = actor.login?.toLowerCase()
    if (login && !people.get(login)?.association) people.set(login, actor)
  }
  const checked = await Promise.all(
    [...people].map(async ([login, actor]) => ((await ask(ref, actor)) ? [login] : [])),
  )
  return new Set(checked.flat())
}
