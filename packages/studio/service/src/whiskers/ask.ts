import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { WHISKERS_TIMEOUT_MS } from './constants'
import type { AnswerSchema, WhiskersRequest } from './types'

const logger = createLogger('studio-whiskers')

/** Asks whiskers as studio, with the token both share. Rejects when no answer comes in time. */
export async function fetchWhiskers(
  path: string,
  { body, method = body ? 'POST' : 'GET', timeoutMs = WHISKERS_TIMEOUT_MS }: WhiskersRequest = {},
): Promise<Response> {
  const { url, internalToken } = studioEnvConfig.whiskers
  return await fetch(new URL(path, url), {
    method,
    headers: {
      accept: 'application/json',
      ...(internalToken && { authorization: `Bearer ${internalToken}` }),
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  })
}

/** `null` when `INTERNAL_TOKEN` is unset, and when whiskers is away, refuses, or makes no sense. */
export async function askWhiskers<T>(
  schema: AnswerSchema<T>,
  path: string,
  request?: WhiskersRequest,
): Promise<T | null> {
  if (!studioEnvConfig.whiskers.internalToken) return null
  try {
    const response = await fetchWhiskers(path, request)
    if (response.ok) return schema.safeParse(await response.json()).data ?? null
    logger.warn({ status: response.status, path }, 'whiskers refused what studio asked')
  } catch (error) {
    logger.warn({ err: error, path }, 'whiskers did not answer studio')
  }
  return null
}
