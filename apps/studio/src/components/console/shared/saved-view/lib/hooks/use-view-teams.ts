import { useQuery } from '@tanstack/react-query'
import { organizationsQuery } from '@/integrations/studio-api'
import { useRetryFailed } from '../../../failed-reads'
import type { ViewTeams } from '../types'

/** The organizations a reader can share with: the ones they belong to. */
export function useViewTeams(): ViewTeams {
  const retry = useRetryFailed()
  const { data, isError } = useQuery({ ...organizationsQuery(), retry: false })
  return {
    teams: data?.map(({ installationId, login }) => ({ installationId, login })) ?? [],
    isMissing: isError && !data,
    retry,
  }
}
