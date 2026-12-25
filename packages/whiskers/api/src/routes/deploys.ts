import { createLogger } from '@code-whiskers/logger'
import { DeployBodySchema } from '@code-whiskers/whiskers-domain'
import {
  admit,
  readIngestBody,
  recordDeploy,
  resolveProject,
  STORE_BODY_LIMITS,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { clientKeyFrom, contentOf, turnAway } from '../shared'

const logger = createLogger('whiskers-deploys')

/** CI and Coolify report deploys with a project client key, the same one SDKs ingest with. */
export const deployRoutes = new Elysia({ name: 'deploys', prefix: '/api' })
  // ┬─┬ノ( º _ ºノ) a release went out to an environment
  // No `body` schema on the route: with one, Elysia reads the body before the key and the budget.
  .post('/:projectId/deploys', async ({ request, path, params, query, set, status }) => {
    const project = await resolveProject(params.projectId, clientKeyFrom(request, query))
    if (!project) return status(401, { error: 'unknown project or bad client key' })
    const refuse = (error: string, code: 400 | 413 | 415 | 422 | 429 | 503 = 422) => {
      logger.warn({ path, status: code, refusal: error }, 'request refused')
      return status(code, { error })
    }
    const refusal = admit(project.id, 'errors')
    if (refusal) return turnAway(set, refusal)
    const body = await readIngestBody(request, STORE_BODY_LIMITS)
    // Others were let in while this one was read.
    const late = admit(project.id, 'errors', 1)
    if (late) return turnAway(set, late)
    if (!body.ok) return refuse(body.error, body.status)
    const content = await contentOf(body.bytes, request.headers.get('content-type'))
    const deploy = DeployBodySchema.safeParse(content)
    if (!deploy.success) {
      const fault = deploy.error.issues[0]
      return refuse(`${fault?.path.join('.') || 'body'}: ${fault?.message}`)
    }
    const outcome = await recordDeploy(project, deploy.data)
    if (!outcome.ok) {
      const { error, waitSeconds } = outcome
      if (waitSeconds) set.headers['retry-after'] = String(waitSeconds)
      return refuse(error, outcome.status)
    }
    logger.info(
      { projectId: project.id, version: outcome.version, environment: outcome.environment },
      'deploy recorded',
    )
    return status(201, {
      id: outcome.deployId,
      release: outcome.version,
      environment: outcome.environment,
    })
  })
