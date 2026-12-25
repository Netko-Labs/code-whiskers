import { formatMessageTime, formatTimeOfDay } from '@/shared/format-date'

const DAY_FORMAT: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
/** `h23`, not `hour12: false`: that can write the hour after midnight as 24. */
const LINE_FORMAT: Intl.DateTimeFormatOptions = {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  fractionalSecondDigits: 3,
  hourCycle: 'h23',
}

/** Each unit ends where it would round up to the next, so that no minute has sixty seconds. */
export function formatDuration(ms: number): string {
  if (ms <= 0) return '0ms'
  if (ms < 0.005) return '<0.01ms'
  if (ms < 0.995) return `${ms.toFixed(2)}ms`
  if (ms < 9.95) return `${ms.toFixed(1)}ms`
  if (ms < 999.5) return `${Math.round(ms)}ms`
  if (ms < 59_995) return `${(ms / 1000).toFixed(2)}s`
  const seconds = Math.round(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

/** A limit somebody chose, the way they would say it: `1s`, not the `1.00s` that lines up below others. */
export function formatLimit(ms: number): string {
  if (ms >= 60_000) return formatDuration(ms)
  return ms < 1000 ? `${Number(ms.toFixed(2))}ms` : `${Number((ms / 1000).toFixed(2))}s`
}

/** Pass `UTC` for a day the worker counted, which begins at its own midnight. */
export function formatDay(date: Date, timeZone?: string): string {
  return date.toLocaleDateString('en-US', { ...DAY_FORMAT, timeZone })
}

/** The day a list groups by, the way people say it. */
export function formatDayName(date: Date, now = new Date()): string {
  const isDaysAgo = (days: number) =>
    date.toDateString() ===
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - days).toDateString()
  if (isDaysAgo(0)) return 'Today'
  return isDaysAgo(1) ? 'Yesterday' : formatDay(date)
}

/** `14:02:07.381`: what a log line shows; the day sits in its band and its tooltip. */
export function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-US', LINE_FORMAT)
}

/** When something happened, in a list: a clock time today, the day with it before that. */
export function formatMoment(date: Date, now = new Date()): string {
  if (date.toDateString() === now.toDateString()) return formatTimeOfDay(date)
  return `${formatDay(date)}, ${formatMessageTime(date)}`
}

/** `Dec 23, 2026, 14:02:07.381`. */
export function formatStamp(date: Date): string {
  return `${date.toLocaleDateString('en-US', { year: 'numeric', ...DAY_FORMAT })}, ${formatClock(date)}`
}

/** `Dec 23, 21:40–22:10`, naming the second day only when it is another one. */
export function formatWindow(from: Date, to: Date): string {
  const isShort = to.getTime() - from.getTime() < 60_000
  const time = isShort ? formatTimeOfDay : formatMessageTime
  const start = `${formatDay(from)}, ${time(from)}`
  if (from.toDateString() === to.toDateString()) return `${start}–${time(to)}`
  return `${start} – ${formatDay(to)}, ${time(to)}`
}
