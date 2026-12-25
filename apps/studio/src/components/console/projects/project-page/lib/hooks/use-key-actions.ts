import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  createWhiskersProjectKey,
  deleteWhiskersProjectKey,
  updateWhiskersProjectKey,
  WHISKERS_QUERY_KEY,
  type WhiskersProject,
} from '@/integrations/whiskers'
import { useConsoleStore } from '../../../../use-console-store'
import type { KeyActions, KeyChange } from '../types'
import { keyChangeWords, keyFailureWords } from '../utils'

function apply(projectId: string, change: KeyChange): Promise<unknown> {
  if (change.kind === 'add') return createWhiskersProjectKey(projectId, change.label)
  if (change.kind === 'delete') return deleteWhiskersProjectKey(projectId, change.key.id)
  const patch = change.kind === 'rename' ? { label: change.label } : { isEnabled: change.isEnabled }
  return updateWhiskersProjectKey(projectId, change.key.id, patch)
}

/** The worker refuses to delete the last enabled key; a refusal comes back as its own sentence. */
export function useKeyActions(project: WhiskersProject): KeyActions {
  const queryClient = useQueryClient()
  const enabled = project.keys.filter((key) => key.isEnabled).length
  const mutation = useMutation({
    mutationFn: (change: KeyChange) => apply(project.id, change),
    onSuccess: (_, change) => {
      const undo =
        change.kind === 'enable' && !change.isEnabled
          ? () => mutation.mutate({ ...change, isEnabled: true })
          : undefined
      useConsoleStore.getState().flash(keyChangeWords(change, enabled === 1), undo)
      return queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY] })
    },
    onError: (error, change) =>
      useConsoleStore.getState().flashFailure(keyFailureWords(change, error)),
  })

  return {
    isPending: mutation.isPending,
    run: (change, onDone) => mutation.mutate(change, { onSuccess: () => onDone?.() }),
  }
}
