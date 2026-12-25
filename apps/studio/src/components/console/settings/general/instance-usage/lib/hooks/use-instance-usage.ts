import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useRetryFailed } from '@/components/console/shared/failed-reads'
import { usageQuery, whiskersInstanceQuery } from '@/integrations/whiskers'
import { USAGE_DAYS } from '../constants'
import type { InstanceUsage } from '../types'
import { lanesOf } from '../utils'

/** The chart stands on its own: without the worker's stats it only loses the words beside it. */
export function useInstanceUsage(): InstanceUsage {
  const usage = useQuery({ ...usageQuery(USAGE_DAYS), retry: false })
  const stats = useQuery({ ...whiskersInstanceQuery(), retry: false })
  const retry = useRetryFailed()
  const worker = stats.data

  return useMemo(() => {
    const days = usage.data ?? []
    return {
      days,
      lanes: lanesOf(days, worker),
      worker,
      isLoading: usage.isPending,
      isError: usage.isLoadingError,
      retry,
    }
  }, [usage.data, usage.isPending, usage.isLoadingError, retry, worker])
}
