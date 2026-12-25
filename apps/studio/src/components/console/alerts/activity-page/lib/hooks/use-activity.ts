import { useQuery } from '@tanstack/react-query'
import { alertFiringsQuery, alertRulesQuery } from '@/integrations/alerts-api'
import { groupByDay } from '@/shared/day-bands'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { isMissed } from '../../../shared/firing-list'
import type { ActivityModel, ActivitySearch } from '../types'

export function useActivity({ rule, missed }: ActivitySearch): ActivityModel {
  const firings = useQuery({ ...alertFiringsQuery(rule), retry: false })
  const rules = useQuery({ ...alertRulesQuery(), retry: false })
  const all = firings.data ?? []
  const unheard = all.filter(isMissed)

  return {
    bands: groupByDay(missed ? unheard : all, ({ createdAt }) => createdAt),
    total: all.length,
    missed: unheard.length,
    ruleName: rule ? (rules.data?.find(({ id }) => id === rule)?.name ?? 'One rule') : null,
    hasRules: rules.data && rules.data.length > 0,
    isLoading: firings.isPending,
    isError: firings.isLoadingError,
    retry: useRetryFailed(),
  }
}
