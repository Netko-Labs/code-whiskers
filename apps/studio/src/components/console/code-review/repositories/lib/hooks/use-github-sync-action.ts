import { useMutation, useQueryClient } from '@tanstack/react-query'
import { syncGithub } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { refetchAfterSync } from '../../../../shared/console-data'
import { useConsoleStore } from '../../../../use-console-store'
import type { GithubSyncState } from '../types'

export function useGithubSyncAction(): GithubSyncState {
  const queryClient = useQueryClient()
  const { mutate, isPending } = useMutation({
    mutationFn: () => syncGithub({ isFresh: true }),
    onSuccess: (result) => {
      useConsoleStore
        .getState()
        .flash(
          result.skipped
            ? 'This session has no GitHub token; sign in with GitHub to sync'
            : `Synced ${result.organizations} installations, ${result.repositories} repositories`,
        )
      return refetchAfterSync(queryClient)
    },
    onError: (error) => useConsoleStore.getState().flash(`Not synced: ${failureReason(error)}`),
  })
  return { sync: () => mutate(), isSyncing: isPending }
}
