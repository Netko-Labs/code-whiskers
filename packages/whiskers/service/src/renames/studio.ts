import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { tellOfProject } from '../mutations'
import { postToStudio } from '../shared/studio'
import { ASK_STUDIO_EVERY_MS } from './constants'
import type { Found, NamedAccount, ProjectLink } from './types'
import { isGivenAway, slugOf } from './utils'

/** Said of no account. One from before it could be told answers like one that is away. */
async function takesNames(token: string): Promise<boolean> {
  try {
    const url = new URL('/api/internal/repositories/renamed', whiskersEnvConfig.app.webBaseUrl)
    const { ok } = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ accounts: [] }),
      signal: AbortSignal.timeout(5_000),
    })
    return ok
  } catch {
    return false
  }
}

/** What GitHub says is of no use before. At once without a token: nobody listens then. */
export async function untilStudioTakesNames(): Promise<void> {
  const token = whiskersEnvConfig.app.internalToken
  while (token && !(await takesNames(token))) await Bun.sleep(ASK_STUDIO_EVERY_MS)
}

/** A project that has another account now goes over like one that somebody linked there. */
export async function tellStudio(
  accounts: NamedAccount[],
  moved: Found<ProjectLink>[],
): Promise<boolean> {
  if (!whiskersEnvConfig.app.internalToken) return true
  if (!(await postToStudio('repositories/renamed', { accounts }))) return false
  for (const { known, today } of moved.filter(isGivenAway)) {
    const project = { id: known.projectId, name: known.projectName, repository: slugOf(today) }
    if (!(await tellOfProject(project, known.slug))) return false
  }
  return true
}
