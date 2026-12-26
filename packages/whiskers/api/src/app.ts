import { createLogger } from '@code-whiskers/logger'
import {
  isSenderGone,
  isServerFault,
  refusalOf,
  refusedRequestOf,
} from '@code-whiskers/observability'
import { reportError } from '@code-whiskers/observability/server'
import { Elysia, problem, ValidationError } from 'elysia'
import { deployRoutes } from './routes/deploys'
import { healthRoutes } from './routes/health'
import { ingestRoutes } from './routes/ingest'
import { insightRoutes } from './routes/insights'
import { internalRoutes, studioOnly } from './routes/internal'
import { issueRoutes } from './routes/issues'
import { otlpRoutes } from './routes/otlp'
import { projectRoutes } from './routes/projects'
import { releaseRoutes } from './routes/releases'
import { reviewRoutes } from './routes/reviews'
import { telemetryRoutes } from './routes/telemetry'
import { webhookRoutes } from './routes/webhooks'

const logger = createLogger('whiskers-api')

/**
 * The 360 tool's whole surface: GitHub webhooks -> AI review, Sentry-compatible ingest, and
 * read-only insights. The app entry (apps/whiskers) just `.listen()`s it.
 */
export const app = new Elysia()
  .error(({ request, path, error, status }) => {
    if (isSenderGone(error, request)) {
      logger.info({ path }, 'the sender went away')
      return
    }
    const refusal = refusalOf(error)
    if (refusal) {
      logger.warn({ path, refusal }, 'a value was sent that no column holds')
      return status(422, { error: refusal })
    }
    const refused = refusedRequestOf(error)
    if (refused) {
      logger.warn({ method: request.method, path, ...refused }, 'request refused')
      if (!(error instanceof ValidationError)) return
      // In production Elysia names the field and keeps what is wrong with it to itself.
      return problem({ ...error.payload, detail: error.message })
    }
    logger.error({ path, err: error }, 'whiskers error')
    // Ingest paths are dropped in beforeSend: whiskers is the sink it would report to.
    if (isServerFault(error)) reportError(error, { path, tags: { transport: 'http' } })
  })
  .use(healthRoutes)
  // (¬_¬) /v1 and /internal answer studio alone
  .use(studioOnly)
  .use(webhookRoutes)
  .use(ingestRoutes)
  .use(deployRoutes)
  .use(insightRoutes)
  .use(reviewRoutes)
  .use(releaseRoutes)
  .use(telemetryRoutes)
  .use(projectRoutes)
  .use(issueRoutes)
  .use(otlpRoutes)
  .use(internalRoutes)

export type App = typeof app
