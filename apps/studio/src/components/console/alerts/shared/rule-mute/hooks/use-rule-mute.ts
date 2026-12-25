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
import { changeNotice, stateOnceArmed } from '../utils'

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
    const write = async (state: AlertRule['state'], before: AlertRule['state']) => {
      showState(queryClient, rule.id, state)
      try {
        await updateAlertRule(rule.id, { isMuted: state === 'muted' })
        void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, ALERTS_KEY] })
      } catch (error) {
        showState(queryClient, rule.id, before)
        useConsoleStore
          .getState()
          .flashFailure(`${rule.name} was not changed: ${failureReason(error)}`)
      }
    }
    const armed = stateOnceArmed(rule)
    const [next, back] = isMuted ? (['muted', armed] as const) : ([armed, 'muted'] as const)
    void write(next, rule.state)
    useConsoleStore.getState().flash(changeNotice(rule.name, next), () => void write(back, next))
  }
}
