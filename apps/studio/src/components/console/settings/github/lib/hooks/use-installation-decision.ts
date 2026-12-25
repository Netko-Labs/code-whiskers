import { useMutation, useQueryClient } from '@tanstack/react-query'
import { decideInstallation, installationsQuery, syncGithub } from '@/integrations/studio-api'
import { refetchAfterSync } from '../../../../shared/console-data'
import { useConsoleStore } from '../../../../use-console-store'
import type { DecisionInput, InstallationDecision } from '../types'
import { decisionFailure, decisionMessage, withDecision } from '../utils'

/** The list changes at once and comes back if studio refuses. */
export function useInstallationDecision(): InstallationDecision {
  const queryClient = useQueryClient()
  const key = installationsQuery().queryKey

  const { mutate } = useMutation({
    mutationFn: ({ installation, isApproved }: DecisionInput) =>
      decideInstallation(installation.installationId, isApproved),
    onMutate: async ({ installation, isApproved }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData(key)
      if (previous) {
        queryClient.setQueryData(
          key,
          withDecision(previous, installation.installationId, isApproved),
        )
      }
      return { previous }
    },
    onError: (error, input, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      useConsoleStore.getState().flashFailure(decisionFailure(input, error))
    },
    onSuccess: async (_result, input) => {
      useConsoleStore.getState().flash(decisionMessage(input))
      // Its repositories belong in the lists right away when the person who approved is in it too.
      if (input.isApproved) await syncGithub({ isFresh: true }).catch(() => null)
      await refetchAfterSync(queryClient)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })

  return {
    approve: (installation) => mutate({ installation, isApproved: true }),
    refuse: (installation) => mutate({ installation, isApproved: false }),
  }
}
