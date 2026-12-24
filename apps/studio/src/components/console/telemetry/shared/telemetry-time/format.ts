const DAY_FORMAT: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
/** `h23`, not `hour12: false`: some locales write the hour after midnight as 24. */
const MINUTE_FORMAT: Intl.DateTimeFormatOptions = {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
}
const SECOND_FORMAT: Intl.DateTimeFormatOptions = { ...MINUTE_FORMAT, second: '2-digit' }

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

/** Pass `UTC` for a day the worker counted, which begins at its own midnight. */
export function formatDay(date: Date, timeZone?: string): string {
  return date.toLocaleDateString(undefined, { ...DAY_FORMAT, timeZone })
}

/** The day a list groups by, the way people say it. */
export function formatDayName(date: Date, now = new Date()): string {
  const isDaysAgo = (days: number) =>
    date.toDateString() ===
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - days).toDateString()
  if (isDaysAgo(0)) return 'Today'
  return isDaysAgo(1) ? 'Yesterday' : formatDay(date)
}

export function formatMinute(date: Date): string {
  return date.toLocaleTimeString(undefined, MINUTE_FORMAT)
}

export function formatSecond(date: Date): string {
  return date.toLocaleTimeString(undefined, SECOND_FORMAT)
}

/** `14:02:07.381`: what a log line shows; the day sits in its band and its tooltip. */
export function formatClock(date: Date): string {
  return date.toLocaleTimeString(undefined, { ...SECOND_FORMAT, fractionalSecondDigits: 3 })
}

/** When something happened, in a list: a clock time today, the day with it before that. */
export function formatMoment(date: Date, now = new Date()): string {
  if (date.toDateString() === now.toDateString()) return formatSecond(date)
  return `${formatDay(date)} ${formatMinute(date)}`
}

export function formatStamp(date: Date): string {
  return `${date.toLocaleDateString(undefined, { year: 'numeric', ...DAY_FORMAT })} ${formatClock(date)}`
}

/** `Dec 23, 21:40 – 22:10`, naming the second day only when it is another one. */
export function formatWindow(from: Date, to: Date): string {
  const isShort = to.getTime() - from.getTime() < 60_000
  const time = isShort ? formatSecond : formatMinute
  const end = from.toDateString() === to.toDateString() ? time(to) : `${formatDay(to)}, ${time(to)}`
  return `${formatDay(from)}, ${time(from)} – ${end}`
}
