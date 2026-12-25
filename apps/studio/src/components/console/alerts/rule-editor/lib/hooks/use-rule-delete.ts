import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import {
  ALERT_FIRINGS_KEY,
  ALERTS_KEY,
  type AlertRule,
  alertRulesQuery,
  deleteAlertRule,
} from '@/integrations/alerts-api'
import { STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useStillHere } from '@/shared/still-here'
import { flash, flashFailure } from '../../../../shared/flash'

export function useRuleDelete(rule: AlertRule): () => void {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isStillHere = useStillHere()

  const { mutate } = useMutation({
    mutationFn: () => deleteAlertRule(rule.id),
    onSuccess: async () => {
      flash(`${rule.name} deleted`)
      // Leaves first: refetching the rule this page shows would only find it gone.
      if (isStillHere()) await navigate({ to: '/console/alerts', ignoreBlocker: true })
      queryClient.setQueryData(alertRulesQuery().queryKey, (rules) =>
        rules?.filter(({ id }) => id !== rule.id),
      )
      for (const key of [ALERTS_KEY, ALERT_FIRINGS_KEY]) {
        void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, key] })
      }
    },
    onError: (error) => flashFailure(`Not deleted: ${failureReason(error)}`),
  })
  return () => mutate()
}
