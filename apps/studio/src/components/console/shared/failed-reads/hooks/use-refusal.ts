import { notifyManager, useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import type { ResponseError } from '@/integrations/observability'
import { refusalOf } from '../utils'

/** What the page that is open was told no with, for as long as nothing on it is without an answer. */
export function useRefusal(): ResponseError | null {
  const queryClient = useQueryClient()
  const subscribe = useCallback(
    (onChange: () => void) =>
      queryClient.getQueryCache().subscribe(notifyManager.batchCalls(onChange)),
    [queryClient],
  )
  const look = () => refusalOf(queryClient)
  return useSyncExternalStore(subscribe, look, look)
}
