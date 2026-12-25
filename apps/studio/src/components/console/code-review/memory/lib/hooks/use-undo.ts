import { useMutation } from '@tanstack/react-query'
import { undoMemoryActivity } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { flash, flashFailure } from '../../../../shared/flash'
import { undoneWords } from '../utils'
import { useRefreshMemory } from './use-refresh-memory'

/** Takes one change back, from its toast or from the activity list. A refusal is said out loud. */
export function useUndo() {
  const refresh = useRefreshMemory()
  return useMutation({
    mutationFn: undoMemoryActivity,
    onSuccess: ({ findings }) => flash(undoneWords(findings)),
    onError: (error) => flashFailure(`Not undone: ${failureReason(error)}`),
    onSettled: refresh,
  })
}
