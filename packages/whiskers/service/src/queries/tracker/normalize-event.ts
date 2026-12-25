import { SentryEventSchema } from '@code-whiskers/whiskers-domain'
import { HIDDEN, withoutCredentials } from '../../shared/credentials'
import { AUTO_IP_ADDRESS, levelOf, messageOf, UNTITLED_EVENT } from '../../tracker'
import {
  breadcrumbsOf,
  breadcrumbTotalOf,
  cut,
  exceptionsOf,
  instant,
  type Loose,
  obj,
  readable,
  readableTags,
  readableText,
  record,
  str,
} from './event-payload'
import type { EventDetail, EventRequest } from './types'

/** Any of them can be a session, so only which ones came is told. */
const cookieNamesOf = (cookies: unknown) =>
  readable(Object.fromEntries(Object.keys(record(cookies)).map((name) => [name, HIDDEN])))

/** Sent as the text it was, as pairs or as an object. */
function queryOf(query: unknown): string | null {
  if (typeof query !== 'object') return str(query)
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(record(query))) params.set(name, String(value))
  return str(params.toString())
}

function requestOf(event: Loose): EventRequest | null {
  const { method, url, query_string: query, headers, cookies, data } = obj(event.request)
  const request = {
    method: str(method),
    url: withoutCredentials(str(url) ?? '') || null,
    query: withoutCredentials(queryOf(query) ?? '') || null,
    headers: readable(headers),
    cookies: cookieNamesOf(cookies),
    data: readable({ data })?.data ?? null,
  }
  return Object.values(request).some((part) => part !== null) ? request : null
}

/** Contexts are named groups; a few SDKs put a bare value among them. */
function contextsOf(event: Loose): Record<string, Loose> {
  return Object.fromEntries(
    Object.entries(obj(event.contexts)).flatMap(([name, context]) => {
      const entries = readable(typeof context === 'object' ? context : { value: context })
      return entries ? [[name, entries]] : []
    }),
  )
}

function userOf(event: Loose): Loose | null {
  const { ip_address: address, ...user } = record(event.user)
  return readable(address === AUTO_IP_ADDRESS ? user : event.user)
}

function sdkOf(event: Loose): string | null {
  const { name, version } = obj(event.sdk)
  return str(name) && [str(name), str(version)].filter(Boolean).join(' ')
}

/** One stored payload, for a human: whatever the SDK sent, in one shape. */
export function normalizeEvent(payload: unknown): EventDetail {
  const event = obj(payload)
  const parsed = SentryEventSchema.safeParse(event)
  const exceptions = exceptionsOf(event)
  return {
    occurredAt: instant(event.timestamp),
    level: parsed.success ? levelOf(parsed.data) : 'error',
    message: cut(parsed.success ? messageOf(parsed.data) : UNTITLED_EVENT),
    environment: str(event.environment),
    release: str(event.release),
    traceId: str(obj(obj(event.contexts).trace).trace_id),
    transaction: readableText(event.transaction),
    logger: str(event.logger),
    dist: str(event.dist),
    serverName: str(event.server_name),
    platform: str(event.platform),
    sdk: sdkOf(event),
    exceptions,
    frames: exceptions.at(0)?.frames ?? [],
    breadcrumbs: breadcrumbsOf(event),
    totalBreadcrumbs: breadcrumbTotalOf(event),
    tags: readableTags(event.tags),
    user: userOf(event),
    request: requestOf(event),
    contexts: contextsOf(event),
    extra: readable(event.extra),
  }
}
