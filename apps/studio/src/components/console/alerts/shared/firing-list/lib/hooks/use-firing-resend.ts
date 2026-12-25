import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useConsoleStore } from '@/components/console/use-console-store'
import {
  ALERT_FIRINGS_KEY,
  ALERTS_KEY,
  type AlertFiring,
  alertRulesQuery,
  resendAlertFiring,
} from '@/integrations/alerts-api'
import { STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import type { FiringResend } from '../types'

/** The answer only says it is on its way; after that the firing says how it goes. */
export function useFiringResend(firing: AlertFiring): FiringResend {
  const queryClient = useQueryClient()
  const { data: hasNobody = false } = useQuery({
    ...alertRulesQuery(),
    retry: false,
    select: (rules) => rules.find(({ id }) => id === firing.ruleId)?.destinationCount === 0,
  })
  const { mutate, isPending, isSuccess } = useMutation({
    mutationFn: () => resendAlertFiring(firing.id),
    onError: (error) =>
      useConsoleStore.getState().flashFailure(`Not sent again: ${failureReason(error)}`),
    onSettled: () =>
      Promise.all(
        [ALERT_FIRINGS_KEY, ALERTS_KEY].map((key) =>
          queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, key] }),
        ),
      ),
  })
  return {
    hasNobody,
    isUnderWay: isPending || (isSuccess && Boolean(firing.isSending)),
    resend: () => mutate(),
  }
}
