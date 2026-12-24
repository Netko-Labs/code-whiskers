import type { RealtimeState } from '@/integrations/realtime'

export const REALTIME_STATE_LABELS: Record<RealtimeState, string> = {
  connecting: 'Connecting',
  connected: 'Live',
  reconnecting: 'Reconnecting',
  closed: 'Disconnected',
}
