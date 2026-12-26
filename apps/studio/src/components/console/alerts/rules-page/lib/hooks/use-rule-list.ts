import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { organizationsQuery } from '@/integrations/studio-api'
import { foreignOwnerIn } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { areOwnersShown, destinationsIn, rulesIn, useAlertScope } from '../../../shared/alert-scope'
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
  const watching = rulesIn(scope, ordered)
  const owner = foreignOwnerIn(scope, orgs.data)
  const needsOrgs = watching.length === 0 && (owner === undefined || !rules.data?.length)

  return {
    scope,
    isForeign: !!owner,
    isOwnerReadFailed: orgs.isLoadingError,
    entries: watching.map((rule) => ({
      rule,
      names: names.namesOf(rule),
      environmentNote: rule.state === 'muted' ? null : environmentNote(rule),
    })),
    hasDestination:
      owner === null && names.destinations
        ? destinationsIn(scope, names.destinations).length > 0
        : undefined,
    isWorkerReached: names.projects !== undefined,
    hasInstallation: orgs.data?.length !== 0,
    isFirstRun: rules.data?.length === 0,
    isOwnerShown: areOwnersShown(scope, orgs.data, watching),
    isLoading: rules.isPending || (needsOrgs && orgs.isPending) || names.isLoading,
    failed:
      rules.isLoadingError || (needsOrgs && orgs.isLoadingError)
        ? 'Rules'
        : reach === 'failed'
          ? 'Projects'
          : null,
    retry: useRetryFailed(),
  }
}
