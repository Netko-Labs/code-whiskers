import { useMutation, useQueryClient } from '@tanstack/react-query'
import { syncGithub } from '@/integrations/studio-api'
import { refetchAfterSync } from '../../../../shared/console-data'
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
    onError: (error: Error) => useConsoleStore.getState().flash(error.message),
  })

  return { sync: () => mutation.mutate(), isPending: mutation.isPending }
}
