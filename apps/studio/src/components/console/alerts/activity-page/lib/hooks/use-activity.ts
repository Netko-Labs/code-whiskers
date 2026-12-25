import { useQuery } from '@tanstack/react-query'
import { alertFiringsQuery, alertRulesQuery } from '@/integrations/alerts-api'
import { organizationsQuery } from '@/integrations/studio-api'
import { groupByDay } from '@/shared/day-bands'
import { firingsIn } from '../../../../shared/console-scope'
import { isUnanswered, useRetryFailed } from '../../../../shared/failed-reads'
import { rulesIn, useAlertScope } from '../../../shared/alert-scope'
import { isMissed } from '../../../shared/firing-list'
import type { ActivityModel, ActivitySearch } from '../types'

/** What the scope heard, or one rule's alerts, which a link opens whatever is picked. */
export function useActivity({ rule, missed }: ActivitySearch): ActivityModel {
  const { scope, reach } = useAlertScope()
  const isReached = rule !== undefined || reach === 'ready'
  const firings = useQuery({
    ...alertFiringsQuery(rule ? { ruleId: rule } : firingsIn(scope)),
    enabled: isReached,
    retry: false,
  })
  const rules = useQuery({ ...alertRulesQuery(), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const all = firings.data ?? []
  const unheard = all.filter(isMissed)
  const isScopeUnread = !isReached && reach === 'failed'

  return {
    scope,
    bands: groupByDay(missed ? unheard : all, ({ createdAt }) => createdAt),
    total: all.length,
    missed: unheard.length,
    ruleName: rule ? (rules.data?.find(({ id }) => id === rule)?.name ?? 'One rule') : null,
    isConnected: orgs.data?.length !== 0,
    hasRules: rules.data && rulesIn(scope, rules.data).length > 0,
    isFirstRun: rules.data?.length === 0,
    // Alerts show as soon as they are here; only an empty page depends on who is connected.
    isLoading: (firings.isPending && !isScopeUnread) || (all.length === 0 && isUnanswered(orgs)),
    failed: isScopeUnread ? 'Projects' : firings.isLoadingError ? 'Activity' : null,
    retry: useRetryFailed(),
  }
}
