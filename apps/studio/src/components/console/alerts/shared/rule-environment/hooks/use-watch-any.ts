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
import { flash, flashFailure } from '../../../../shared/flash'
import type { RuleChange } from '../types'
import { anyEnvironment } from '../utils'

function show(queryClient: QueryClient, id: string, change: RuleChange['next']) {
  queryClient.setQueryData(alertRulesQuery().queryKey, (rules) =>
    rules?.map((rule) => (rule.id === id ? { ...rule, ...change } : rule)),
  )
  queryClient.setQueryData(alertRuleQuery(id).queryKey, (rule) => rule && { ...rule, ...change })
}

/** Takes the environment off a project's rules at once, and back where studio refuses, with Undo. */
export function useWatchAny(): (project: string, rules: AlertRule[]) => void {
  const queryClient = useQueryClient()

  const write = async (rule: AlertRule, { next, before }: RuleChange) => {
    show(queryClient, rule.id, next)
    try {
      await updateAlertRule(rule.id, next)
      void queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, ALERTS_KEY] })
    } catch (error) {
      show(queryClient, rule.id, before)
      flashFailure(`${rule.name} was not changed: ${failureReason(error)}`)
    }
  }

  return (project, rules) => {
    const changes = rules.map((rule) => ({ rule, change: anyEnvironment(rule) }))
    for (const { rule, change } of changes) void write(rule, change)
    flash(`${project} is watched in any environment`, () => {
      for (const { rule, change } of changes) {
        void write(rule, { next: change.before, before: change.next })
      }
    })
  }
}
