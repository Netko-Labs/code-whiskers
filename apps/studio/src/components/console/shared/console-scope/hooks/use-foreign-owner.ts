import { useQuery } from '@tanstack/react-query'
import { organizationsQuery } from '@/integrations/studio-api'
import { isUnanswered, useRetryFailed } from '../../failed-reads'
import type { ConsoleScope } from '../types'
import { foreignOwnerIn } from '../utils'

export function useMembership(scope: ConsoleScope) {
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const foreignOwner = foreignOwnerIn(scope, orgs.data)
  return {
    foreignOwner,
    retry: useRetryFailed(),
    isLoading: foreignOwner === undefined && isUnanswered(orgs),
    isFailed: foreignOwner === undefined && !isUnanswered(orgs),
  }
}

/** Null when no membership is needed or it is known, undefined while unread. */
export function useForeignOwner(scope: ConsoleScope) {
  return useMembership(scope).foreignOwner
}
