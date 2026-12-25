import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type ApiKey, apiKeysQuery, revokeApiKey } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { ApiKeyRevoke } from '../types'
import { markRevoked } from '../utils'

/** Optimistic: the key moves to Revoked at once and comes back if studio refuses. */
export function useApiKeyRevoke(): ApiKeyRevoke {
  const queryClient = useQueryClient()
  const key = apiKeysQuery().queryKey

  const mutation = useMutation({
    mutationFn: (apiKey: ApiKey) => revokeApiKey(apiKey.id),
    onMutate: async (apiKey) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData(key)
      if (previous) queryClient.setQueryData(key, markRevoked(previous, apiKey.id, new Date()))
      return { previous }
    },
    onError: (error, apiKey, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      useConsoleStore
        .getState()
        .flashFailure(`${apiKey.name} was not revoked: ${failureReason(error)}`)
    },
    onSuccess: (_result, apiKey) => useConsoleStore.getState().flash(`${apiKey.name} revoked`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })

  return { revoke: (apiKey) => mutation.mutate(apiKey) }
}
