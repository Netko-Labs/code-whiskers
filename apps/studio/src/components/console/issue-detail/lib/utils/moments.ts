import type { WhiskersEventDetail } from '@/integrations/whiskers'
import { formatDay, formatTimeOfDay, MINUTE_MS, SECOND_MS } from '@/shared/format-date'
import { LATE_MS } from '../constants'

/** By the SDK's own clock when it sent one: what it reports around the error is on that clock too. */
export function errorInstantOf(event: WhiskersEventDetail): Date {
  return event.occurredAt ?? event.receivedAt
}

/** When it happened, for an event that came in long after; null for any other. */
export function lateInstantOf({ occurredAt, receivedAt }: WhiskersEventDetail): Date | null {
  const isLate = occurredAt && receivedAt.getTime() - occurredAt.getTime() > LATE_MS
  return isLate ? occurredAt : null
}

/** Sentry sends seconds since the epoch or ISO strings; null for anything else. */
export function instantOf(value: Date | string | null): Date | null {
  if (!value) return null
  const isEpoch = typeof value === 'string' && /^[\d.]+$/.test(value)
  const date = new Date(isEpoch ? Number(value) * SECOND_MS : value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function clockOf(value: Date | string | null): string {
  const date = instantOf(value)
  return date ? formatTimeOfDay(date) : ''
}

/** `Dec 23, 14:02:07`. */
export function stampOf(date: Date): string {
  return `${formatDay(date)}, ${formatTimeOfDay(date)}`
}

function durationText(ms: number): string {
  if (ms < SECOND_MS) return `${Math.round(ms)}ms`
  if (ms < MINUTE_MS) return `${(ms / SECOND_MS).toFixed(1)}s`
  const minutes = Math.floor(ms / MINUTE_MS)
  if (minutes < 60) {
    return `${minutes}m ${String(Math.floor((ms % MINUTE_MS) / SECOND_MS)).padStart(2, '0')}s`
  }
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
}

/** How long before (−) or after (+) the error; blank when the SDK sent no time. */
export function offsetOf(value: Date | string | null, error: Date): string {
  const date = instantOf(value)
  if (!date) return ''
  const ms = date.getTime() - error.getTime()
  if (ms === 0) return '0ms'
  return `${ms < 0 ? '−' : '+'}${durationText(Math.abs(ms))}`
}
