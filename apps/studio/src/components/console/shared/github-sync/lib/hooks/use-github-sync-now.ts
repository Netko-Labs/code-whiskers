import { useMutation, useQueryClient } from '@tanstack/react-query'
import { syncGithub } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { refetchAfterSync } from '../../../console-data'
import { flash, flashFailure } from '../../../flash'
import type { GithubSyncNow } from '../types'
import { syncMessage } from '../utils'

/** The same sync sign-in runs, on demand: after installing the App on a new account, say. */
export function useGithubSyncNow(): GithubSyncNow {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => syncGithub({ isFresh: true }),
    onSuccess: (result) => {
      const say = result.skipped ? flashFailure : flash
      say(syncMessage(result))
      return refetchAfterSync(queryClient)
    },
    onError: (error) => flashFailure(`Not synced: ${failureReason(error)}`),
  })

  return { sync: () => mutation.mutate(), isPending: mutation.isPending }
}
