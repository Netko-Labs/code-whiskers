import type { QueryClient } from '@tanstack/react-query'

export type RenderPageOptions = {
  /** The address's search, `?scope=…` included. */
  search?: string
  /** Puts what the page is supposed to know into the cache. */
  seed?: (queryClient: QueryClient) => void
}
