import { useQuery } from '@tanstack/react-query'
import { useRetryFailed } from '@/components/console/shared/failed-reads'
import { whiskersProjectQuery } from '@/integrations/whiskers'
import { PROJECT_REFRESH_MS } from '../constants'
import type { ProjectRead } from '../types'
import { isGone } from '../utils'

/** Realtime refreshes it when something lands; the interval only keeps its ages honest. */
export function useProject(projectId: string): ProjectRead {
  const retry = useRetryFailed()
  const query = useQuery({
    ...whiskersProjectQuery(projectId),
    retry: false,
    refetchInterval: PROJECT_REFRESH_MS,
  })
  const isMissing = isGone(query.error)
  return {
    project: isMissing ? undefined : query.data,
    isMissing,
    isError: query.isError && !query.data && !isMissing,
    retry,
  }
}
