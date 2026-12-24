import type { RealtimeState } from '../lib'
import { useRealtimeStore } from './use-realtime-store'

export function useRealtimeState(): RealtimeState {
  return useRealtimeStore((store) => store.state)
}
