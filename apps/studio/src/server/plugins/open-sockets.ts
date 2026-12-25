import { startSocketRecheck } from '@code-whiskers/studio-service'
import { definePlugin } from 'nitro'

// Registered before shutdown.ts, so the recheck stops before the pool closes.
export default definePlugin((nitroApp) => {
  const stop = startSocketRecheck()
  nitroApp.hooks.hook('close', stop)
})
