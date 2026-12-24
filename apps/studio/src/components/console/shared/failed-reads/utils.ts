import type { QueryClient } from '@tanstack/react-query'

/** Asks again for whatever on the page did not load, and leaves alone what did. */
export function retryFailed(queryClient: QueryClient): Promise<void> {
  return queryClient.refetchQueries({
    type: 'active',
    predicate: ({ state }) => state.status === 'error',
  })
}
