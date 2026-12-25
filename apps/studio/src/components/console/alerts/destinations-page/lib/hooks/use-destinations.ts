import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { integrationsQuery, organizationsQuery } from '@/integrations/studio-api'
import { useMinute } from '@/shared/format-date'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { useSteadyOrder } from '../../../shared/steady-order'
import type { DestinationsModel } from '../types'
import { byTrouble, entriesOf } from '../utils'

export function useDestinations(): DestinationsModel {
  const destinations = useQuery({ ...integrationsQuery(), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const rules = useQuery({ ...alertRulesQuery(), retry: false })
  useMinute()
  const ordered = useSteadyOrder(destinations.data ?? [], byTrouble, ({ name }) => name)

  return {
    entries: entriesOf(ordered, rules.data),
    installations: orgs.data ?? [],
    isLoading: destinations.isPending || orgs.isPending || rules.isPending,
    isError: destinations.isLoadingError || orgs.isLoadingError,
    retry: useRetryFailed(),
  }
}
