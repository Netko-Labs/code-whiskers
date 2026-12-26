import { definePlugin } from 'nitro'

/**
 * Nitro lets whatever it says under /assets be kept for a year, that a file is missing included. In
 * a deploy the old container is asked for files of the new one, and a CDN would go on denying them.
 */
export default definePlugin((nitroApp) => {
  nitroApp.hooks.hook('response', ({ status, headers }, { req }) => {
    if (status >= 400 && new URL(req.url).pathname.startsWith('/assets/')) {
      headers.set('cache-control', 'no-store')
    }
  })
})
