import { useQuery } from '@tanstack/react-query'
import { useRealtimeState } from '@/integrations/realtime'
import { workerPulseQuery } from '@/integrations/studio-api'
import { useOutage } from '../../outage'
import { PULSE_MS } from '../constants'

/**
 * Whether a change made now would show up here by itself. The worker announces what arrives, so one
 * that is down looks like a quiet one until somebody asks; the shell says why from there.
 */
export function useIsLive(isFollowing = true): boolean {
  const connection = useRealtimeState()
  const outage = useOutage()
  const { isSuccess } = useQuery({
    ...workerPulseQuery(),
    enabled: isFollowing,
    refetchInterval: PULSE_MS,
  })
  return connection === 'connected' && outage === null && isSuccess
}
