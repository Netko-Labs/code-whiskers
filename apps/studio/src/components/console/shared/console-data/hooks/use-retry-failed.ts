import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

/** Asks again for everything on screen that failed, whichever part asked for it. */
export function useRetryFailed(): () => void {
  const queryClient = useQueryClient()
  return useCallback(
    () =>
      void queryClient.refetchQueries({
        type: 'active',
        predicate: (query) => query.state.status === 'error',
      }),
    [queryClient],
  )
}
