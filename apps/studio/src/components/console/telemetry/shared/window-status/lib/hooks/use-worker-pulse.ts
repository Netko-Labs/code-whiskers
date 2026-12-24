import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { retryFailed } from '@/components/console/shared/failed-reads'
import { whiskersLatestTelemetryQuery } from '@/integrations/whiskers'
import type { WorkerPulse } from '../types'
import { pulseOf } from '../utils'
import { PULSE_MS, PULSE_RETRY_MS } from '../values'

/**
 * Whether the worker answers. It announces what arrives, so one that is down looks like a quiet one
 * until it is asked. As soon as it answers, whatever failed on the page meanwhile is read again.
 */
export function useWorkerPulse(isFollowing: boolean): WorkerPulse {
  const queryClient = useQueryClient()
  const pulse = pulseOf(
    useQuery({
      ...whiskersLatestTelemetryQuery(undefined),
      enabled: isFollowing,
      retry: false,
      refetchInterval: (query) => (query.state.status === 'error' ? PULSE_RETRY_MS : PULSE_MS),
    }),
  )

  useEffect(() => {
    if (pulse === 'answering') void retryFailed(queryClient)
  }, [pulse, queryClient])

  return pulse
}
