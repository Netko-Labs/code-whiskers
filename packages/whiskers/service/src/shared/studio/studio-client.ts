import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { repositoryIdOf } from './repository-id'
import type { StudioAnswer, StudioWrite } from './types'

const logger = createLogger('whiskers-studio')

/** A webhook must not pay a studio round trip per event. */
const TTL_MS = 60_000
/** Read once a review, which must have what somebody taught a moment ago. */
const NEVER_KEPT = new Set(['memory'])
const cache = new Map<string, { at: number; value: unknown; headers: Headers }>()

function repositoryIn(about: object): string | undefined {
  const slug = 'repo' in about ? about.repo : 'scope' in about ? about.scope : undefined
  return typeof slug === 'string' ? slug : undefined
}

/** After a rename studio may know only the new name of a repository, or still the old one. */
async function repositoryIdIn(about: object): Promise<number | undefined> {
  const repository = repositoryIn(about)
  return repository ? await repositoryIdOf(repository) : undefined
}

/**
 * Reads studio's /api/internal/*. A studio that is down or unconfigured degrades to `fallback`
 * rather than failing the review; `isKnown` is false only when a configured one did not answer.
 */
export async function readFromStudio<T>(
  path: string,
  params: Record<string, string>,
  fallback: T,
): Promise<StudioAnswer<T>> {
  const token = whiskersEnvConfig.app.internalToken
  if (!token) return { value: fallback, headers: new Headers(), isKnown: true }

  const asked = { path, repository: repositoryIn(params) }
  const url = new URL(`/api/internal/${path}`, whiskersEnvConfig.app.webBaseUrl)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  const key = url.toString()
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) {
    return { value: hit.value as T, headers: hit.headers, isKnown: true }
  }

  try {
    const repositoryId = await repositoryIdIn(params)
    if (repositoryId) url.searchParams.set('repositoryId', String(repositoryId))
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) {
      logger.warn({ ...asked, status: response.status }, 'studio lookup failed')
      return { value: fallback, headers: response.headers, isKnown: false }
    }
    const value = (await response.json()) as T
    if (!NEVER_KEPT.has(path)) {
      cache.set(key, { at: Date.now(), value, headers: response.headers })
    }
    return { value, headers: response.headers, isKnown: true }
  } catch (error) {
    logger.warn({ ...asked, err: error }, 'studio unreachable')
    return { value: fallback, headers: new Headers(), isKnown: false }
  }
}

/** Writes to studio's /api/internal/* and says what came of it. Never throws. */
export async function writeToStudio(path: string, body: object): Promise<StudioWrite> {
  const token = whiskersEnvConfig.app.internalToken
  if (!token) return { isDone: false, status: null, value: null }
  const told = { path, repository: repositoryIn(body) }
  try {
    const response = await fetch(
      new URL(`/api/internal/${path}`, whiskersEnvConfig.app.webBaseUrl),
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/json',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ ...body, repositoryId: await repositoryIdIn(body) }),
        signal: AbortSignal.timeout(10_000),
      },
    )
    const { ok: isDone, status } = response
    if (!isDone) logger.warn({ ...told, status }, 'studio write failed')
    const value: unknown = isDone ? await response.json().catch(() => null) : null
    return { isDone, status, value }
  } catch (error) {
    logger.warn({ ...told, err: error }, 'studio unreachable')
    return { isDone: false, status: null, value: null }
  }
}

export const postToStudio = async (path: string, body: object): Promise<boolean> =>
  (await writeToStudio(path, body)).isDone

export function dropStudioCache(path: string): void {
  for (const key of cache.keys()) if (key.includes(`/api/internal/${path}`)) cache.delete(key)
}
