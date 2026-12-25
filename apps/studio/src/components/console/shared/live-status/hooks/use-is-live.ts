import { useRealtimeState } from '@/integrations/realtime'
import { useOutage } from '../../outage'

/** Whether a change made now would show up here by itself. */
export function useIsLive(): boolean {
  const connection = useRealtimeState()
  return useOutage() === null && connection === 'connected'
}
