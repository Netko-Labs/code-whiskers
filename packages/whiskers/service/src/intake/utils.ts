import type { Refusals } from '../mutations/usage'
import { MINUTE_MS, SECOND_MS } from '../shared/time'
import { MAX_WAIT_SECONDS } from './constants'
import type { Budget, Signal } from './types'

/** What a budget holds now: it refills evenly, up to one minute's worth. */
export const leftOf = ({ left, at }: Budget, perMinute: number, now: number): number =>
  Math.min(perMinute, left + ((now - at) * perMinute) / MINUTE_MS)

/** Until one more fits. */
export function waitSecondsOf(left: number, perMinute: number): number {
  const seconds = ((1 - left) * MINUTE_MS) / perMinute / SECOND_MS
  return Math.min(MAX_WAIT_SECONDS, Math.max(1, Math.ceil(seconds)))
}

export function perProject(refusals: Refusals[]): Map<string, Record<Signal, number>> {
  const totals = new Map<string, Record<Signal, number>>()
  for (const { projectId, signal, count } of refusals) {
    const known = totals.get(projectId) ?? { errors: 0, telemetry: 0 }
    totals.set(projectId, { ...known, [signal]: known[signal] + count })
  }
  return totals
}
