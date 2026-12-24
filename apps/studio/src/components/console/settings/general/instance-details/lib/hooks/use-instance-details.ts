import { useQuery } from '@tanstack/react-query'
import { instanceHealthQuery, instanceQuery } from '@/integrations/studio-api'
import type { InstanceDetails } from '../types'
import { versionsOf, workerState } from '../utils'

export function useInstanceDetails(): InstanceDetails {
  const instance = useQuery({ ...instanceQuery(), retry: false })
  const health = useQuery({ ...instanceHealthQuery(), retry: false })

  return {
    baseUrl: instance.data?.baseUrl,
    environment: instance.data?.environment,
    worker: health.isError
      ? { state: 'dashed', tone: 'neutral', text: 'Unknown: studio did not answer' }
      : health.data && workerState(health.data),
    checkedAt: health.data?.checkedAt,
    versions: versionsOf(instance.data?.release, health.data?.release),
    isLoading: instance.isPending,
  }
}
