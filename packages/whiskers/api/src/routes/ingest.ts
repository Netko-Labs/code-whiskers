import { createLogger } from '@code-whiskers/logger'
import {
  admit,
  beginBody,
  EVENT_BODY_LIMITS,
  envelopeKeyOf,
  eventItemOf,
  ingestEvent,
  isPacked,
  MAX_ENVELOPE_HEADER_BYTES,
  MAX_EVENT_BYTES,
  parseStoreEvent,
  readIngestBody,
  resolveProject,
  STORE_BODY_LIMITS,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { clientKeyFrom, type RouteContext, turnAwayEvent } from '../shared'

const logger = createLogger('whiskers-ingest')

/** An SDK drops what is refused without a word, so the log says why nothing came in. */
function refuse(set: RouteContext['set'], path: string, status: number, error: string) {
  logger.warn({ path, status, refusal: error }, 'request refused')
  set.status = status
  return { error }
}

/** Sentry SDK compatibility surface: the envelope endpoint plus the legacy store API. */
export const ingestRoutes = new Elysia({ name: 'ingest', prefix: '/api' })
  // (ノ´ヮ`)ノ*: envelopes in, issues out
  .post('/:projectId/envelope', async ({ request, path, params, query, set }) => {
    const key = clientKeyFrom(request, query)
    // An envelope that a page's own server forwards past an ad blocker comes with nothing beside it:
    // its first line names the key. Until that is known to be one no more is read, or unpacked.
    const begun =
      key || isPacked(request) ? undefined : await beginBody(request, MAX_ENVELOPE_HEADER_BYTES)
    const project = await resolveProject(
      params.projectId,
      key ?? (begun && envelopeKeyOf(begun.head)),
    )
    if (!project) {
      set.status = 401
      return { error: 'unknown project or bad sentry_key' }
    }
    const refusal = admit(project.id, 'errors')
    if (refusal) return turnAwayEvent(set, refusal)
    const body = await readIngestBody(request, EVENT_BODY_LIMITS, begun)
    const item = body.ok ? eventItemOf(body.bytes) : undefined
    const isFree = body.ok && !item && body.bytes.length <= MAX_EVENT_BYTES
    // Others were let in while this one was read.
    const late = admit(project.id, 'errors', isFree ? 0 : 1)
    if (late) return turnAwayEvent(set, late)
    if (!body.ok) return refuse(set, path, body.status, body.error)
    const event = item && parseStoreEvent(item)
    if (event) await ingestEvent(project.id, event)
    logger.info({ projectId: project.id, events: event ? 1 : 0 }, 'envelope ingested')
    return { id: event?.event_id ?? crypto.randomUUID().replaceAll('-', '') }
  })
  // (￣▽￣)ノ legacy /store — one JSON event per POST
  .post('/:projectId/store', async ({ request, path, params, query, set }) => {
    const project = await resolveProject(params.projectId, clientKeyFrom(request, query))
    if (!project) {
      set.status = 401
      return { error: 'unknown project or bad sentry_key' }
    }
    const refusal = admit(project.id, 'errors')
    if (refusal) return turnAwayEvent(set, refusal)
    const body = await readIngestBody(request, STORE_BODY_LIMITS)
    const late = admit(project.id, 'errors', 1)
    if (late) return turnAwayEvent(set, late)
    if (!body.ok) return refuse(set, path, body.status, body.error)
    const event = parseStoreEvent(body.bytes)
    if (!event) return refuse(set, path, 400, 'malformed event')
    await ingestEvent(project.id, event)
    return { id: event.event_id ?? crypto.randomUUID().replaceAll('-', '') }
  })
