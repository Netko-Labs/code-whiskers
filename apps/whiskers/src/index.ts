import { createLogger } from '@code-whiskers/logger'
import { initServerTelemetry, shutdownTelemetry } from '@code-whiskers/observability/server'
import { app } from '@code-whiskers/whiskers-api'
import { assertProductionEnv, whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { closeDb } from '@code-whiskers/whiskers-repository'
import {
  reviewProvider,
  saveRefusals,
  startAlertLoop,
  startIntakeLoop,
  startNameLoop,
  startReactionLoop,
  startRetentionLoop,
  startReviewLoops,
  startUsageLoop,
  stopReviews,
} from '@code-whiskers/whiskers-service'

const logger = createLogger('whiskers')
/** With the 25 seconds the reviews may take before, still within the 30 a container gets. */
const REQUESTS_PATIENCE_MS = 4_000

for (const warning of assertProductionEnv()) logger.warn(warning)
const { app: appConfig, observability } = whiskersEnvConfig
initServerTelemetry(observability)
if (!appConfig.dev && !observability.dsn) {
  logger.warn('error reporting is off: set SENTRY_DSN to report to code-whiskers')
}
// The full app lives in @code-whiskers/whiskers-api; the entry just starts the Bun server.
// Bun's default closes a request after ten silent seconds; a model or GitHub takes longer to answer.
app.listen({ port: appConfig.port, idleTimeout: 255 })
const url = process.env.PORTLESS_URL ?? `http://localhost:${appConfig.port}`
logger.info(`🚀 whiskers server listening on ${url}`)
reviewProvider()
  .then((provider) => provider.status())
  .then(({ provider, problems }) => {
    for (const problem of problems) logger.warn({ provider }, `reviewer: ${problem}`)
  })
  .catch((error: unknown) => logger.warn({ err: error }, 'reviewer status unavailable'))
startNameLoop()
startAlertLoop()
startIntakeLoop()
startRetentionLoop()
startUsageLoop()
startReactionLoop()
startReviewLoops()

const shutdown = async (signal: string) => {
  logger.info({ signal }, 'shutting down')
  await stopReviews().catch((error: unknown) => {
    logger.warn({ err: error }, 'reviews not handed over; they count as lost in minutes')
  })
  await Promise.race([app.stop(), Bun.sleep(REQUESTS_PATIENCE_MS)])
  await saveRefusals().catch((error: unknown) => {
    logger.warn({ err: error }, 'what was turned away in the last minute is not counted')
  })
  await closeDb()
  await shutdownTelemetry()
  process.exit(0)
}
process.once('SIGTERM', () => void shutdown('SIGTERM'))
process.once('SIGINT', () => void shutdown('SIGINT'))
