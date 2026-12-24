import { MINUTE_MS, SECOND_MS } from '../constants'

const CLOCK = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
const STAMP = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/** By the SDK's own clock when it sent one: what it reports around the error is on that clock too. */
export function errorInstantOf(event: { occurredAt: Date | null; receivedAt: Date }): Date {
  return event.occurredAt ?? event.receivedAt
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
  return date ? CLOCK.format(date) : ''
}

export function stampOf(date: Date): string {
  return STAMP.format(date)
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
