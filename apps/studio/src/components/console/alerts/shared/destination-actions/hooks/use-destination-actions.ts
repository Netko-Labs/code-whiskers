import { useMutation } from '@tanstack/react-query'
import { deleteIntegration, testIntegration } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { flash, flashFailure } from '../../../../shared/flash'
import type { DestinationActions, DestinationTarget } from '../types'
import { useRefreshDestinations } from './use-refresh-destinations'

export function useDestinationActions(): DestinationActions {
  const refresh = useRefreshDestinations()
  const test = useMutation({
    mutationFn: ({ id }: DestinationTarget) => testIntegration(id),
    onSuccess: (result, { name }) =>
      result.delivered
        ? flash(`Test delivered to ${name}`)
        : flashFailure(`The test did not arrive: ${name} ${result.error ?? 'did not take it'}`),
    onError: (error) => flashFailure(`The test was not sent: ${failureReason(error)}`),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: ({ id }: DestinationTarget) => deleteIntegration(id),
    onSuccess: (_, { name }) => flash(`${name} deleted`),
    onError: (error, { name }) => flashFailure(`${name} was not deleted: ${failureReason(error)}`),
    onSettled: refresh,
  })

  return {
    testingId: test.isPending ? test.variables.id : null,
    test: test.mutate,
    remove: remove.mutate,
  }
}
