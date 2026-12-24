import type { RealtimeState } from '@/integrations/realtime'
import { REALTIME_STATE_LABELS } from '../../../../shared/live-status'
import type { LastAnswer, WindowState, WorkerPulse } from './types'
import { PULSE_LABELS } from './values'

/** By its last answer, not by its status: that turns to pending each time a silent worker is asked. */
export function pulseOf({ dataUpdatedAt, errorUpdatedAt }: LastAnswer): WorkerPulse {
  if (errorUpdatedAt > dataUpdatedAt) return 'silent'
  return dataUpdatedAt > 0 ? 'answering' : 'asked'
}

/** A window that slides is as live as the connection and the worker behind it; an exact one stands still. */
export function windowStatusOf(
  isFixed: boolean,
  connection: RealtimeState,
  pulse: WorkerPulse,
): WindowState {
  if (isFixed) return { isLive: false }
  if (connection !== 'connected') return { isLive: false, label: REALTIME_STATE_LABELS[connection] }
  return { isLive: pulse === 'answering', label: PULSE_LABELS[pulse] }
}
