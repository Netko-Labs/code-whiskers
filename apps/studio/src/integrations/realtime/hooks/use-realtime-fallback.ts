import { useRealtimeState } from './use-realtime-state'

/** A `refetchInterval` for pages that follow announcements: they poll while there are none. */
export function useRealtimeFallback(everyMs: number): number | false {
  return useRealtimeState() === 'connected' ? false : everyMs
}
