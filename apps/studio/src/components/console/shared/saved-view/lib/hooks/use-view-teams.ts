import { useQuery } from '@tanstack/react-query'
import { organizationsQuery } from '@/integrations/studio-api'
import type { ViewTeams } from '../types'

/** The organizations a reader can share with: the ones they belong to. */
export function useViewTeams(): ViewTeams {
  const { data, isError, refetch } = useQuery({ ...organizationsQuery(), retry: false })
  return {
    teams: data?.map(({ installationId, login }) => ({ installationId, login })) ?? [],
    isMissing: isError && !data,
    retry: () => void refetch(),
  }
}
