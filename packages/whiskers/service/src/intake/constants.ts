import { MINUTE_MS } from '../shared/time'
import type { Signal } from './types'

export const SIGNALS: readonly Signal[] = ['errors', 'telemetry']

export const COUNTED_AS: Record<Signal, string> = {
  errors: 'errors and deploy reports',
  telemetry: 'log lines and spans',
}

/** Whoever has to wait longer than that is told so when they come back. */
export const MAX_WAIT_SECONDS = 60
export const INTAKE_INTERVAL_MS = MINUTE_MS
