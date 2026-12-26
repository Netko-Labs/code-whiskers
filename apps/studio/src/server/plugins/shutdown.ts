import { shutdownTelemetry } from '@code-whiskers/observability/server'
import { closeDb } from '@code-whiskers/studio-repository'
import { announceStop } from '@code-whiskers/studio-service'
import { definePlugin } from 'nitro'
import { CLOSE_GOING_AWAY, closeAllPeers } from '../realtime'

/**
 * Registered before srvx's own SIGTERM handler, so sockets close with 1001 (browsers reconnect to
 * the next container) while HTTP drains. Nitro fires `close` once srvx is done; only then may the
 * pool go, and the error queue flushes last.
 *
 * Then the process leaves, whatever still has a timer in it. It lets nobody in from the signal on,
 * and until it is gone the proxy goes on sending it requests.
 */
export default definePlugin((nitroApp) => {
  let isTold = false
  const drain = () => {
    isTold = true
    announceStop()
    closeAllPeers(CLOSE_GOING_AWAY, 'server shutting down')
  }
  process.once('SIGTERM', drain)
  process.once('SIGINT', drain)
  nitroApp.hooks.hook('close', async () => {
    await closeDb()
    await shutdownTelemetry()
    // Nitro also closes an app it is about to load anew, in development.
    if (isTold) process.exit(0)
  })
})
