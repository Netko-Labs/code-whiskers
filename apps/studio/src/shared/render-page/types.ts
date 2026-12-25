import type { QueryClient } from '@tanstack/react-query'

export type RenderPageOptions = {
  /** For what shows where one is; most pages do not ask. */
  path?: string
  /** The address's search, `?scope=…` included. */
  search?: string
  /** Puts what the page is supposed to know into the cache. */
  seed?: (queryClient: QueryClient) => void
}
