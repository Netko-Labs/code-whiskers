import { REALTIME_STATE_LABELS } from '../../../../shared/live-status'
import type { WorkerPulse } from './types'

/** How long "Live" is believed without asking, and how often a worker that fell silent is asked. */
export const PULSE_MS = 30_000
export const PULSE_RETRY_MS = 5_000

export const PULSE_LABELS: Record<WorkerPulse, string> = {
  asked: REALTIME_STATE_LABELS.connecting,
  answering: REALTIME_STATE_LABELS.connected,
  silent: 'Not updating',
}
