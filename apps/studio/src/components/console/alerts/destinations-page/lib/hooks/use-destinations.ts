import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { integrationsQuery, organizationsQuery } from '@/integrations/studio-api'
import { useMinute } from '@/shared/format-date'
import { ownerInView } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { destinationsIn, useAlertScope } from '../../../shared/alert-scope'
import { useSteadyOrder } from '../../../shared/steady-order'
import type { DestinationsModel } from '../types'
import { byTrouble, entriesOf } from '../utils'

export function useDestinations(): DestinationsModel {
  const { scope, reach } = useAlertScope()
  const destinations = useQuery({ ...integrationsQuery(), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const rules = useQuery({ ...alertRulesQuery(), retry: false })
  useMinute()
  const ordered = useSteadyOrder(destinations.data ?? [], byTrouble, ({ name }) => name)
  const installations = orgs.data ?? []
  const isUnread = destinations.isLoadingError || orgs.isLoadingError

  return {
    scope,
    entries: entriesOf(destinationsIn(scope, ordered, rules.data), rules.data),
    all: ordered,
    installations,
    isOwnerShown: installations.length > 1 && !ownerInView(scope),
    isLoading: destinations.isPending || orgs.isPending || rules.isPending || reach === 'resolving',
    failed: isUnread ? 'Destinations' : reach === 'failed' ? 'Projects' : null,
    retry: useRetryFailed(),
  }
}
