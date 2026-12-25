import { useQuery } from '@tanstack/react-query'
import { whiskersLatestTelemetryQuery } from '@/integrations/whiskers'
import { PULSE_MS } from '../constants'

/**
 * Whether the worker answers. It announces what arrives, so one that is down looks like a quiet one
 * until somebody asks; the shell takes it from there.
 */
export function useWorkerPulse(isFollowing: boolean): boolean {
  const { isSuccess } = useQuery({
    ...whiskersLatestTelemetryQuery(undefined),
    enabled: isFollowing,
    retry: false,
    refetchInterval: PULSE_MS,
  })
  return isSuccess
}
