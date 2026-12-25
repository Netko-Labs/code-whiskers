import { useMutation, useQueryClient } from '@tanstack/react-query'
import { deleteSavedQuery, savedQueriesQuery, updateSavedQuery } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { flash, flashFailure } from '../../../../shared/flash'
import type { SavedQueryActions } from '../types'

export function useSavedQueryActions(): SavedQueryActions {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: savedQueriesQuery().queryKey })
  const deleting = useMutation({ mutationFn: deleteSavedQuery, onSettled: refresh })

  return {
    isDeleting: deleting.isPending,
    update: async (saved, patch) => {
      await updateSavedQuery(saved.id, patch)
      await refresh()
      flash(`${patch.name ?? saved.name} updated`)
    },
    remove: async (saved) => {
      try {
        await deleting.mutateAsync(saved.id)
        flash(`${saved.name} deleted`)
        return true
      } catch (error) {
        flashFailure(`${saved.name} was not deleted: ${failureReason(error)}`)
        return false
      }
    },
  }
}
