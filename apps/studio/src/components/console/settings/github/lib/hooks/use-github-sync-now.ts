import { useMutation, useQueryClient } from '@tanstack/react-query'
import { syncGithub } from '@/integrations/studio-api'
import { refetchAfterSync } from '../../../../shared/console-data'
import { failureReason } from '../../../../shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { GithubSyncNow } from '../types'
import { syncMessage } from '../utils'

/** The same sync sign-in runs, on demand: after installing the App on a new account, say. */
export function useGithubSyncNow(): GithubSyncNow {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => syncGithub({ isFresh: true }),
    onSuccess: (result) => {
      void refetchAfterSync(queryClient)
      useConsoleStore.getState().flash(syncMessage(result))
    },
    onError: (error) => useConsoleStore.getState().flash(`Not synced: ${failureReason(error)}`),
  })

  return { sync: () => mutation.mutate(), isPending: mutation.isPending }
}
