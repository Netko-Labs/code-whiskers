import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { StudioAnswer } from './types'

const logger = createLogger('whiskers-studio')

/** A webhook must not pay a studio round trip per event. */
const TTL_MS = 60_000
const cache = new Map<string, { at: number; value: unknown; headers: Headers }>()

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

  const url = new URL(`/api/internal/${path}`, whiskersEnvConfig.app.webBaseUrl)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  const key = url.toString()
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) {
    return { value: hit.value as T, headers: hit.headers, isKnown: true }
  }

  try {
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) {
      logger.warn({ path, status: response.status }, 'studio lookup failed')
      return { value: fallback, headers: response.headers, isKnown: false }
    }
    const value = (await response.json()) as T
    cache.set(key, { at: Date.now(), value, headers: response.headers })
    return { value, headers: response.headers, isKnown: true }
  } catch (error) {
    logger.warn({ path, err: String(error) }, 'studio unreachable')
    return { value: fallback, headers: new Headers(), isKnown: false }
  }
}

/** Writes to studio's /api/internal/*; failures are the caller's to log, never to throw past. */
export async function postToStudio(path: string, body: unknown): Promise<boolean> {
  const token = whiskersEnvConfig.app.internalToken
  if (!token) return false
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
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      },
    )
    if (!response.ok) logger.warn({ path, status: response.status }, 'studio write failed')
    return response.ok
  } catch (error) {
    logger.warn({ path, err: String(error) }, 'studio unreachable')
    return false
  }
}

export function dropStudioCache(path: string): void {
  for (const key of cache.keys()) if (key.includes(`/api/internal/${path}`)) cache.delete(key)
}
