import { createLogger } from '@code-whiskers/logger'
import {
  admit,
  ingestEvent,
  parseEnvelope,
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
    const project = await resolveProject(params.projectId, clientKeyFrom(request, query))
    if (!project) {
      set.status = 401
      return { error: 'unknown project or bad sentry_key' }
    }
    const refusal = admit(project.id, 'errors')
    if (refusal) return turnAwayEvent(set, refusal)
    const body = await readIngestBody(request)
    if (!body.ok) return refuse(set, path, body.status, body.error)
    const event = parseEnvelope(body.bytes)
    // Others were let in while this one was read. An envelope without an event takes nothing.
    const late = event && admit(project.id, 'errors', 1)
    if (late) return turnAwayEvent(set, late)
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
    if (!body.ok) return refuse(set, path, body.status, body.error)
    const event = parseStoreEvent(body.bytes)
    if (!event) return refuse(set, path, 400, 'malformed event')
    const late = admit(project.id, 'errors', 1)
    if (late) return turnAwayEvent(set, late)
    await ingestEvent(project.id, event)
    return { id: event.event_id ?? crypto.randomUUID().replaceAll('-', '') }
  })
