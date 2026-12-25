import { createLogger } from '@code-whiskers/logger'
import {
  ingestEvent,
  parseEnvelope,
  parseStoreEvent,
  readIngestBody,
  resolveProject,
  STORE_BODY_LIMITS,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { clientKeyFrom } from '../shared'

const logger = createLogger('whiskers-ingest')

/** Sentry SDK compatibility surface: the envelope endpoint plus the legacy store API. */
export const ingestRoutes = new Elysia({ name: 'ingest', prefix: '/api' })
  // (ノ´ヮ`)ノ*: envelopes in, issues out
  .post('/:projectId/envelope', async ({ request, params, query, set }) => {
    const project = await resolveProject(params.projectId, clientKeyFrom(request, query))
    if (!project) {
      set.status = 401
      return { error: 'unknown project or bad sentry_key' }
    }
    const body = await readIngestBody(request)
    if (!body.ok) {
      set.status = body.status
      return { error: body.error }
    }
    const event = parseEnvelope(body.bytes)
    if (event) await ingestEvent(project.id, event)
    logger.info({ projectId: project.id, events: event ? 1 : 0 }, 'envelope ingested')
    return { id: event?.event_id ?? crypto.randomUUID().replaceAll('-', '') }
  })
  // (￣▽￣)ノ legacy /store — one JSON event per POST
  .post('/:projectId/store', async ({ request, params, query, set }) => {
    const project = await resolveProject(params.projectId, clientKeyFrom(request, query))
    if (!project) {
      set.status = 401
      return { error: 'unknown project or bad sentry_key' }
    }
    const body = await readIngestBody(request, STORE_BODY_LIMITS)
    if (!body.ok) {
      set.status = body.status
      return { error: body.error }
    }
    const event = parseStoreEvent(body.bytes)
    if (!event) {
      set.status = 400
      return { error: 'malformed event' }
    }
    await ingestEvent(project.id, event)
    return { id: event.event_id ?? crypto.randomUUID().replaceAll('-', '') }
  })
