import { useMutation, useQueryClient } from '@tanstack/react-query'
import { countOf } from '@/components/shared/stats'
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
            ? 'No GitHub account is linked to this sign-in'
            : `GitHub lists ${countOf(result.repositories, 'repository', 'repositories')} for you`,
        )
      return refetchAfterSync(queryClient)
    },
    onError: (error) => useConsoleStore.getState().flash(`Not synced: ${failureReason(error)}`),
  })
  return { sync: () => mutate(), isSyncing: isPending }
}
