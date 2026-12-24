import { startAlertDeliverySweep } from '@code-whiskers/studio-service'
import { definePlugin } from 'nitro'

// Registered before shutdown.ts: what is on its way still has to write down how it went.
export default definePlugin((nitroApp) => {
  const stop = startAlertDeliverySweep()
  nitroApp.hooks.hook('close', stop)
})
