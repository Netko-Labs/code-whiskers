import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { pingDatabase } from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './internal'

/** Open to anyone. Coolify reads the status code; studio brings its token to hear if it would be taken. */
export const healthRoutes = new Elysia({ name: 'health' })
  // ٩(◕‿◕)۶ health check — is the cat awake?
  .get('/health', async ({ set, request }) => {
    const isHealthy = await pingDatabase()
    const token = request.headers.get('authorization')
    set.status = isHealthy ? 200 : 503
    const { release, environment } = whiskersEnvConfig.observability
    return {
      status: isHealthy ? 'ok' : 'degraded',
      release,
      environment,
      checks: { database: isHealthy, ...(token && { token: authorized(token) }) },
    }
  })
