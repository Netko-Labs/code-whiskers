import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { organizationsQuery } from '@/integrations/studio-api'
import { useRuleNames } from '../../../shared/rule-names'
import { useSteadyOrder } from '../../../shared/steady-order'
import type { RuleListModel } from '../types'
import { byUrgency, newsOf } from '../utils'

export function useRuleList(): RuleListModel {
  const rules = useQuery({ ...alertRulesQuery(), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const names = useRuleNames()
  const ordered = useSteadyOrder(rules.data ?? [], byUrgency, newsOf)
  const installations = orgs.data?.length ?? 0

  return {
    entries: ordered.map((rule) => ({ rule, names: names.namesOf(rule) })),
    hasDestination: names.destinations && names.destinations.length > 0,
    isWorkerReached: names.projects !== undefined,
    hasInstallation: installations > 0,
    isOwnerShown: installations > 1,
    isLoading: rules.isPending || orgs.isPending || names.isLoading,
    isError: rules.isLoadingError || orgs.isLoadingError,
    retry: () => {
      void rules.refetch()
      void orgs.refetch()
    },
    retryNames: names.retry,
  }
}
