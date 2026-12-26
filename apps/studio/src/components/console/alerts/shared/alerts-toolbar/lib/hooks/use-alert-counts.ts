import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { destinationTrouble, integrationsQuery } from '@/integrations/studio-api'
import { useForeignOwner } from '../../../../../shared/console-scope'
import { isUnanswered } from '../../../../../shared/failed-reads'
import { destinationsIn, rulesIn, useAlertScope } from '../../../alert-scope'
import type { AlertCounts } from '../types'

/** Of the scope that is on. They appear once known; blank beats a fake zero. */
export function useAlertCounts(): AlertCounts {
  const { scope, reach } = useAlertScope()
  const readRules = useQuery({ ...alertRulesQuery(), retry: false })
  const { data: destinations } = useQuery({ ...integrationsQuery(), retry: false })
  const { data: rules } = readRules
  const foreignOwner = useForeignOwner(scope)
  const isKnown = reach === 'ready' && foreignOwner === null && !isUnanswered(readRules)
  const watching = isKnown ? rules && rulesIn(scope, rules) : undefined
  const told = isKnown ? destinations && destinationsIn(scope, destinations, rules) : undefined

  return {
    rules: watching?.length,
    destinations: told?.length,
    firing: watching?.filter((rule) => rule.state === 'firing').length,
    failing: told?.filter(destinationTrouble).length,
    isBare: !scope.value && rules?.length === 0 && destinations?.length === 0,
  }
}
