import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { integrationsQuery, organizationsQuery } from '@/integrations/studio-api'
import { useMinute } from '@/shared/format-date'
import { foreignOwnerIn, ownerInView } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { areOwnersShown, destinationsIn, useAlertScope } from '../../../shared/alert-scope'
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
  const shown = destinationsIn(scope, ordered, rules.data)
  const needsOrgs = shown.length === 0 && (!!ownerInView(scope) || !destinations.data?.length)
  const isUnread = destinations.isLoadingError || (needsOrgs && orgs.isLoadingError)

  return {
    scope,
    isForeign: !!foreignOwnerIn(scope, orgs.data),
    isOwnerReadFailed: orgs.isLoadingError,
    entries: entriesOf(shown, rules.data),
    all: ordered,
    installations: orgs.data ?? [],
    isOwnerShown: areOwnersShown(scope, orgs.data, shown),
    isLoading:
      destinations.isPending ||
      (needsOrgs && orgs.isPending) ||
      rules.isPending ||
      reach === 'resolving',
    failed: isUnread ? 'Destinations' : reach === 'failed' ? 'Projects' : null,
    retry: useRetryFailed(),
  }
}
