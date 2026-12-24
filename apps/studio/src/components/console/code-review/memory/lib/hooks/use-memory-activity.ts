import { useQuery } from '@tanstack/react-query'
import { memoryActivityQuery } from '@/integrations/studio-api'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { ActivityState } from '../types'
import { useUndo } from './use-undo'

/** Everything people and the reviewer changed, newest first, each undoable once. */
export function useMemoryActivity(): ActivityState {
  const retry = useRetryFailed()
  const { data, isPending, isError } = useQuery({ ...memoryActivityQuery(), retry: false })
  const undo = useUndo()

  return {
    entries: data ?? [],
    isLoading: isPending,
    isError: isError && !data,
    retry,
    undo: (entry) => undo.mutate(entry.id),
    // Until the list says "Undone": a refresh cut short by another ends before it does.
    undoingId: undo.isError ? null : (undo.variables ?? null),
  }
}
