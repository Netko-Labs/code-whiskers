import { createLogger } from '@code-whiskers/logger'
import { isServerFault, refusalOf, refusedRequestOf } from '@code-whiskers/observability'
import { reportError } from '@code-whiskers/observability/server'
import { GithubUnasked } from '@code-whiskers/studio-service'
import { Elysia, problem, ValidationError } from 'elysia'
import { alertRoutes } from './routes/alerts'
import { githubRoutes } from './routes/github'
import { ingestRoutes } from './routes/ingest'
import { installationRoutes } from './routes/installations'
import { instanceRoutes } from './routes/instance'
import { integrationRoutes } from './routes/integrations'
import { internalRoutes } from './routes/internal'
import { keyRoutes } from './routes/keys'
import { mcpRoutes } from './routes/mcp'
import { memberRoutes } from './routes/members'
import { memoryRoutes } from './routes/memory'
import { savedQueryRoutes } from './routes/saved-queries'
import { sessionRoutes } from './routes/session'
import { triageRoutes } from './routes/triage'
import { authStatusOf, forwardToWhiskers, originGuard, postOnly, whiskersOnly } from './shared'

const logger = createLogger('api')

/**
 * What people decide and set up. better-auth is mounted apart from it, at `/api/auth`, and the
 * Sentry-shaped ingest paths are handed to the whiskers worker untouched.
 */
export const app = new Elysia({ prefix: '/api' })
  .error(({ request, path, error, status }) => {
    if (error instanceof GithubUnasked) return status(424, error.message)
    const refusal = refusalOf(error)
    if (refusal) {
      logger.warn({ path, refusal }, 'a value was sent that no column holds')
      return status(422, refusal)
    }
    const refused = refusedRequestOf(error)
    if (refused) {
      logger.warn({ method: request.method, path, ...refused }, 'request refused')
      if (!(error instanceof ValidationError)) return
      // In production Elysia names the field and keeps what is wrong with it to itself.
      return problem({ ...error.payload, detail: error.message })
    }
    logger.error({ path, err: error }, 'API error')
    // Forwarded ingest paths are dropped in beforeSend, so a whiskers outage cannot feed itself.
    if (isServerFault(error)) reportError(error, { path, tags: { transport: 'http' } })
    const authStatus = authStatusOf(error)
    if (authStatus !== null) return status(authStatus, 'The session could not be read')
  })
  // (・_・ヾ writes come from our own pages
  .use(originGuard)
  // (¬_¬) /api/internal answers whiskers alone
  .use(whiskersOnly)
  // (｡•̀ᴗ-)✧ same-origin session check
  .use(sessionRoutes)
  // (ᵔᴥᵔ) installations and repositories, synced from GitHub
  .use(githubRoutes)
  // (｀・ω・´) which installations may let people in
  .use(installationRoutes)
  // (￣ω￣) which GitHub App this instance runs
  .use(instanceRoutes)
  // (ﾉ◕ヮ◕)ﾉ teammates, for assigning and the Members section
  .use(memberRoutes)
  // (ﾟДﾟ;) alert rules
  .use(alertRoutes)
  // (っ˘ω˘ς) webhooks alerts are delivered to
  .use(integrationRoutes)
  // (￣^￣)ゞ API keys: scripts reading /v1, agents on /api/mcp
  .use(keyRoutes)
  // (｀・ω・´) repo memory: what the reviewer knows, written by people and learned in review
  .use(memoryRoutes)
  // (ง •̀_•́)ง coding agents drive the review loop over MCP
  .use(mcpRoutes)
  // (￣▽￣)b saved telemetry views
  .use(savedQueryRoutes)
  // ʕ·ᴥ·ʔ service-to-service: whiskers asks what humans have decided
  .use(internalRoutes)
  // (•̀ᴗ•́) resolve, snooze, dismiss — durable, not just in the browser
  .use(triageRoutes)
  // (=^･ω･^=) Sentry SDKs post here, from any origin
  .use(ingestRoutes)
  // ┬─┬ノ( º _ ºノ) CI reports deploys with the same client key
  .post('/:projectId/deploys', ({ request }) => forwardToWhiskers(request))
  .all('/:projectId/deploys', postOnly('CI reports deploys here, with the key of the project.'))

export type App = typeof app
