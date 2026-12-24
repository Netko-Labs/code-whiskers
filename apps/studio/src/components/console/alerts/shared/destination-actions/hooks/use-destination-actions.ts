import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ALERTS_KEY } from '@/integrations/alerts-api'
import {
  deleteIntegration,
  integrationsQuery,
  STUDIO_QUERY_KEY,
  testIntegration,
} from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { DestinationActions, DestinationTarget } from '../types'

const flash = (message: string) => useConsoleStore.getState().flash(message)

export function useDestinationActions(): DestinationActions {
  const queryClient = useQueryClient()
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: integrationsQuery().queryKey }),
      queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, ALERTS_KEY] }),
    ])
  const test = useMutation({
    mutationFn: ({ id }: DestinationTarget) => testIntegration(id),
    onSuccess: (result, { name }) =>
      flash(
        result.delivered
          ? `Test delivered to ${name}`
          : `The test did not arrive: ${name} ${result.error ?? 'did not take it'}`,
      ),
    onError: (error) => flash(`The test was not sent: ${failureReason(error)}`),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: ({ id }: DestinationTarget) => deleteIntegration(id),
    onSuccess: (_, { name }) => flash(`${name} deleted`),
    onError: (error, { name }) => flash(`${name} was not deleted: ${failureReason(error)}`),
    onSettled: refresh,
  })

  return {
    testingId: test.isPending ? test.variables.id : null,
    test: test.mutate,
    remove: remove.mutate,
  }
}
