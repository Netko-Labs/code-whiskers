import {
  DEFAULT_RELEASE,
  INGEST_PATHS,
  REFUSAL_MAX,
  REFUSED_REQUESTS,
  REFUSED_VALUES,
} from './constants'
import type { EnvRecord, RefusedRequest } from './types'

export const releaseOf = (env: EnvRecord): string =>
  env.SENTRY_RELEASE || env.SOURCE_COMMIT || DEFAULT_RELEASE

/** Staging runs with NODE_ENV=production, so it must set SENTRY_ENVIRONMENT. */
export const environmentOf = (env: EnvRecord): string =>
  env.SENTRY_ENVIRONMENT || (env.NODE_ENV === 'production' ? 'production' : 'development')

/** `http(s)://<public key>@<host>/<project id>`, the shape every Sentry SDK accepts. */
export function isValidDsn(dsn: string): boolean {
  try {
    const url = new URL(dsn)
    const isHttp = url.protocol === 'https:' || url.protocol === 'http:'
    return isHttp && url.username !== '' && /\/\d+$/.test(url.pathname)
  } catch {
    return false
  }
}

/** A malformed DSN is treated as unset: the SDK would only log and drop every event. */
export const dsnOf = (value: string | undefined): string | undefined =>
  value && isValidDsn(value) ? value : undefined

export const isIgnoredPath = (path: string, extra: readonly RegExp[] = []): boolean =>
  [...INGEST_PATHS, ...extra].some((pattern) => pattern.test(path))

const partOf = (value: unknown, name: string): unknown =>
  typeof value === 'object' && value !== null ? Reflect.get(value, name) : undefined

/** No status means nobody decided to fail: a bug. Deliberate HTTP errors below 500 are not. */
export function isServerFault(error: unknown): boolean {
  const status = partOf(error, 'status')
  return typeof status !== 'number' || status >= 500
}

/** Whoever sent the request went away before its body was complete, as a phone does in a tunnel. */
export const isSenderGone = (error: unknown, { signal }: Request): boolean =>
  signal.aborted && partOf(error, 'name') === 'AbortError'

/** `query.limit: expected number`, for each thing a schema found wrong; null for any other error. */
function wrongPartsOf(error: unknown): string | null {
  const issues = partOf(error, 'all')
  if (!Array.isArray(issues)) return null
  const parts = issues.map((issue) => {
    const path = partOf(issue, 'path')
    const place = path === 'root' ? [] : [path]
    return `${[partOf(error, 'type'), ...place].join('.')}: ${partOf(issue, 'message')}`
  })
  return parts.join('; ')
}

/**
 * What a request got wrong, when Elysia refused it. An error of GitHub's has a status too, and there
 * it is us who were refused. Elysia's error holds the whole body, and the reason it gives for one it
 * cannot read may quote it: neither goes into a log.
 */
export function refusedRequestOf(error: unknown): RefusedRequest | null {
  if (isServerFault(error)) return null
  const refusal = REFUSED_REQUESTS[String(partOf(error, 'code'))] ?? wrongPartsOf(error)
  if (refusal === null) return null
  return { status: Number(partOf(error, 'status')), refusal: refusal.slice(0, REFUSAL_MAX) }
}

/**
 * What is wrong with a value Postgres would not take; null for any other error. Drizzle keeps the
 * driver's error as the cause of its own.
 */
export function refusalOf(error: unknown): string | null {
  const cause = error instanceof Error ? error.cause : null
  const state = cause instanceof Error ? Reflect.get(cause, 'errno') : null
  return typeof state === 'string' ? (REFUSED_VALUES[state] ?? null) : null
}
