import type { AnyRouter } from '@tanstack/react-router'
import { CONSOLE_PAGES } from './constants'

/** What the router would fetch on the first visit to each page. One that fails is asked again then. */
export function fetchPages(router: Pick<AnyRouter, 'routesById' | 'loadRouteChunk'>): void {
  for (const [id, route] of Object.entries(router.routesById)) {
    if (id.startsWith(CONSOLE_PAGES)) router.loadRouteChunk(route)?.catch(() => undefined)
  }
}
