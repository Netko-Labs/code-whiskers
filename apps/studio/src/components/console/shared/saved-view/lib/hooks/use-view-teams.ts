import { useQuery } from '@tanstack/react-query'
import { organizationsQuery } from '@/integrations/studio-api'
import { useRetryFailed } from '../../../failed-reads'
import type { ViewFormProps, ViewTeams } from '../types'
import { teamsFor } from '../utils'

/** The organizations a reader can share with, and the one the view is shared with now. */
export function useViewTeams(initial: ViewFormProps['initial']): ViewTeams {
  const retry = useRetryFailed()
  const { data, isError } = useQuery({ ...organizationsQuery(), retry: false })
  return {
    teams: data ? teamsFor(data, initial) : [],
    isMissing: isError && !data,
    retry,
  }
}
