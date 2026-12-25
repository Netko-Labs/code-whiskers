import type {
  LogFilterQuery,
  TelemetryRangeQuery,
  TraceFilterQuery,
} from '@code-whiskers/whiskers-domain'
import type {
  LogFilter,
  Refusal,
  TelemetryScope,
  TraceFilter,
} from '@code-whiskers/whiskers-service'
import type { RouteContext } from './types'

export function projectIdsOf(value: string | undefined): string[] | undefined {
  const ids = value
    ?.split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  return ids?.length ? ids : undefined
}

/**
 * A project client key, as Sentry SDKs send it (`?sentry_key=`, `X-Sentry-Auth`) or as a deploy
 * script does (`Authorization: DSN <key>`).
 */
export function clientKeyFrom(
  request: Request,
  query: Record<string, string | undefined>,
): string | undefined {
  if (query.sentry_key) return query.sentry_key
  const dsn = request.headers.get('authorization')?.match(/^DSN\s+(\S+)$/i)?.[1]
  if (dsn) return dsn
  return request.headers.get('x-sentry-auth')?.match(/sentry_key=([^,\s]+)/)?.[1]
}

/** What a script sent, as JSON or as a form of that type; null when it is neither. */
export async function contentOf(bytes: Uint8Array, type: string | null): Promise<unknown> {
  const text = new TextDecoder().decode(bytes)
  try {
    if (!type?.includes('form')) return JSON.parse(text)
    const form = new Response(text, { headers: { 'content-type': type } })
    return Object.fromEntries(await form.formData())
  } catch {
    return null
  }
}

/** The 429 to a project that sent too much; exporters and scripts go by `Retry-After`. */
export function turnAway(set: RouteContext['set'], { waitSeconds, error }: Refusal) {
  set.status = 429
  set.headers['retry-after'] = String(waitSeconds)
  return { error }
}

/**
 * The same to a Sentry SDK. By `Retry-After` alone it would hold back sessions and everything else
 * as well; with this one beside it, it reads this one and waits with errors only.
 */
export function turnAwayEvent(set: RouteContext['set'], refusal: Refusal) {
  set.headers['x-sentry-rate-limits'] = `${refusal.waitSeconds}:error:project`
  return turnAway(set, refusal)
}

export function telemetryScopeOf(query: TelemetryRangeQuery): TelemetryScope {
  return {
    projectIds: projectIdsOf(query.projectId),
    environment: query.environment,
    from: query.from,
    to: query.to,
  }
}

export function logFilterOf(query: LogFilterQuery): LogFilter {
  return {
    ...telemetryScopeOf(query),
    service: query.service,
    levels: query.levels,
    query: query.q,
    traceId: query.traceId,
    spanId: query.spanId,
    attrs: query.attrs,
  }
}

export function traceFilterOf(query: TraceFilterQuery): TraceFilter {
  return {
    ...telemetryScopeOf(query),
    service: query.service,
    query: query.q,
    hasErrors: query.errors === 'true',
    minMs: query.minMs,
  }
}
