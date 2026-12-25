import { useQuery } from '@tanstack/react-query'
import { isNotFound } from '@/integrations/observability'
import { whiskersProjectQuery, whiskersReleaseQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { ReleaseDetailState } from '../types'

export function useReleaseDetail(projectId: string, version: string): ReleaseDetailState {
  const retry = useRetryFailed()
  const release = useQuery({
    ...whiskersReleaseQuery(projectId, version),
    enabled: projectId !== '',
    retry: false,
  })
  const project = useQuery({
    ...whiskersProjectQuery(projectId),
    enabled: projectId !== '',
    retry: false,
  })
  const isGone = isNotFound(release.error)
  return {
    detail: release.data,
    project: project.data,
    isMissing: projectId === '' || isGone,
    isError: release.isError && !release.data && !isGone,
    retry,
  }
}
