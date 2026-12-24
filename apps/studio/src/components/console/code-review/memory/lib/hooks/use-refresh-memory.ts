import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { memoryActivityQuery, memoryQuery } from '@/integrations/studio-api'

/** Every change moves both lists: the notes, and the record of who changed them. */
export function useRefreshMemory(): () => Promise<unknown> {
  const queryClient = useQueryClient()
  return useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: memoryQuery().queryKey }),
        queryClient.invalidateQueries({ queryKey: memoryActivityQuery().queryKey }),
      ]),
    [queryClient],
  )
}
