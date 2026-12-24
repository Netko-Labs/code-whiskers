import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import {
  ALERTS_KEY,
  type AlertRule,
  alertRuleQuery,
  alertRulesQuery,
  updateAlertRule,
} from '@/integrations/alerts-api'
import { STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'

function showState(queryClient: QueryClient, id: string, state: AlertRule['state']) {
  queryClient.setQueryData(alertRulesQuery().queryKey, (rules) =>
    rules?.map((rule) => (rule.id === id ? { ...rule, state } : rule)),
  )
  queryClient.setQueryData(alertRuleQuery(id).queryKey, (rule) => rule && { ...rule, state })
}

/** Mutes or arms at once, puts it back if studio refuses, and offers the way back either way. */
export function useRuleMute(): (rule: AlertRule, isMuted: boolean) => void {
  const queryClient = useQueryClient()

  return (rule, isMuted) => {
    const write = async (nextMuted: boolean, before: AlertRule['state']) => {
      showState(queryClient, rule.id, nextMuted ? 'muted' : 'armed')
      try {
        await updateAlertRule(rule.id, { isMuted: nextMuted })
        void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, ALERTS_KEY] })
      } catch (error) {
        showState(queryClient, rule.id, before)
        useConsoleStore.getState().flash(`${rule.name} was not changed: ${failureReason(error)}`)
      }
    }
    void write(isMuted, rule.state)
    useConsoleStore
      .getState()
      .flash(
        isMuted ? `${rule.name} muted until you arm it` : `${rule.name} armed`,
        () => void write(!isMuted, isMuted ? 'muted' : 'armed'),
      )
  }
}
