import { useMutation, useQueryClient } from '@tanstack/react-query'
import { sendWhiskersTestEvent, WHISKERS_QUERY_KEY } from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { TestEventSender } from '../types'

/** The worker makes one event itself and takes it in as if an SDK had sent it. */
export function useSendTestEvent(projectId: string, onLanded?: () => void): TestEventSender {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => sendWhiskersTestEvent(projectId),
    onSuccess: () => {
      onLanded?.()
      void queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY] })
    },
    onError: (error) =>
      useConsoleStore
        .getState()
        .flashFailure(`The test event was not sent: ${failureReason(error)}`),
  })
  return { send: () => mutation.mutate(), isPending: mutation.isPending }
}
