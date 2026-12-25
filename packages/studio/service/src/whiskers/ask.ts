import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { WhiskersRefusalSchema } from '@code-whiskers/studio-domain'
import { WHISKERS_REFUSED_UNSAID, WHISKERS_TIMEOUT_MS } from './constants'
import type { AnswerSchema, WhiskersRequest } from './types'
import { WhiskersRefusal } from './whiskers-refusal'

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

async function refusalIn(response: Response): Promise<WhiskersRefusal> {
  const { data } = WhiskersRefusalSchema.safeParse(await response.json().catch(() => null))
  return new WhiskersRefusal(data?.error ?? WHISKERS_REFUSED_UNSAID)
}

/** As `askWhiskers`, for what a person typed: a value whiskers will not take is an answer. */
export async function askOrHearWhy<T>(
  schema: AnswerSchema<T>,
  path: string,
  request?: WhiskersRequest,
): Promise<T | WhiskersRefusal | null> {
  if (!studioEnvConfig.whiskers.internalToken) return null
  try {
    const response = await fetchWhiskers(path, request)
    if (response.ok) return schema.safeParse(await response.json()).data ?? null
    logger.warn({ status: response.status, path }, 'whiskers refused what studio asked')
    if (response.status === 422) return await refusalIn(response)
  } catch (error) {
    logger.warn({ err: error, path }, 'whiskers did not answer studio')
  }
  return null
}

/** `null` when `INTERNAL_TOKEN` is unset, and when whiskers is away, refuses, or makes no sense. */
export async function askWhiskers<T>(
  schema: AnswerSchema<T>,
  path: string,
  request?: WhiskersRequest,
): Promise<T | null> {
  const answer = await askOrHearWhy(schema, path, request)
  return answer instanceof WhiskersRefusal ? null : answer
}
