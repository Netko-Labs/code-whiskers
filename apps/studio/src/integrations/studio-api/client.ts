import type { ZodType } from 'zod'
import { ResponseError } from '@/integrations/observability'

export const STUDIO_QUERY_KEY = 'studio'

const STATUS_MESSAGE: Record<number, string> = {
  401: 'Your session ended — sign in again',
  403: 'You do not have access to that',
  404: 'That no longer exists',
}

/**
 * A route that knows why says so in `{ message }`, which wins. Plain text may be only the status by
 * its name or a proxy's page, so it counts where there is no sentence for the status.
 */
async function failureMessage(response: Response): Promise<string> {
  const known = STATUS_MESSAGE[response.status]
  const unexplained =
    known ?? (response.status < 500 ? 'The server refused it' : 'The server did not answer')
  const text = await response.text().catch(() => '')
  try {
    const body = JSON.parse(text) as { detail?: string; message?: string; summary?: string }
    return body.summary ?? body.detail ?? body.message ?? unexplained
  } catch {
    return known || !text || text.trimStart().startsWith('<') ? unexplained : text
  }
}

/** Studio's own API is same-origin; these are browser-only like the whiskers ones. */
export async function fetchStudio<T>(
  path: string,
  schema: ZodType<T>,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  if (typeof window === 'undefined') {
    throw new Error(`studio ${path} was requested on the server; these queries are client-only`)
  }
  const response = await fetch(`/api${path}`, {
    method,
    headers: body
      ? { accept: 'application/json', 'content-type': 'application/json' }
      : { accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw new ResponseError(await failureMessage(response), response.status)
  return schema.parse(await response.json())
}
