import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { organizationsQuery } from '@/integrations/studio-api'
import { ownerInView } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { destinationsIn, rulesIn, useAlertScope } from '../../../shared/alert-scope'
import { useEnvironmentNote } from '../../../shared/rule-environment'
import { useRuleNames } from '../../../shared/rule-names'
import { useSteadyOrder } from '../../../shared/steady-order'
import type { RuleListModel } from '../types'
import { byUrgency, newsOf } from '../utils'

export function useRuleList(): RuleListModel {
  const { scope, reach } = useAlertScope()
  const rules = useQuery({ ...alertRulesQuery(), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const names = useRuleNames()
  const environmentNote = useEnvironmentNote()
  const ordered = useSteadyOrder(rules.data ?? [], byUrgency, newsOf)
  const installations = orgs.data?.length ?? 0

  return {
    scope,
    entries: rulesIn(scope, ordered).map((rule) => ({
      rule,
      names: names.namesOf(rule),
      environmentNote: rule.state === 'muted' ? null : environmentNote(rule),
    })),
    hasDestination: names.destinations && destinationsIn(scope, names.destinations).length > 0,
    isWorkerReached: names.projects !== undefined,
    hasInstallation: installations > 0,
    isFirstRun: rules.data?.length === 0,
    isOwnerShown: installations > 1 && !ownerInView(scope),
    isLoading: rules.isPending || orgs.isPending || names.isLoading,
    failed:
      rules.isLoadingError || orgs.isLoadingError
        ? 'Rules'
        : reach === 'failed'
          ? 'Projects'
          : null,
    retry: useRetryFailed(),
  }
}
