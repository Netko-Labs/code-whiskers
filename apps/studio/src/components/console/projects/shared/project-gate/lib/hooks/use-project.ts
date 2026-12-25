import { useQuery } from '@tanstack/react-query'
import { useRetryFailed } from '@/components/console/shared/failed-reads'
import { isNotFound } from '@/integrations/observability'
import { whiskersProjectQuery } from '@/integrations/whiskers'
import { PROJECT_REFRESH_MS } from '../constants'
import type { ProjectRead } from '../types'

/** Realtime refreshes it when something lands; the interval only keeps its ages honest. */
export function useProject(projectId: string): ProjectRead {
  const retry = useRetryFailed()
  const query = useQuery({
    ...whiskersProjectQuery(projectId),
    retry: false,
    refetchInterval: PROJECT_REFRESH_MS,
  })
  const isMissing = isNotFound(query.error)
  return {
    project: isMissing ? undefined : query.data,
    isMissing,
    isError: query.isError && !query.data && !isMissing,
    retry,
  }
}
