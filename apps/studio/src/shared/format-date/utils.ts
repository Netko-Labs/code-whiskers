const MINUTE_MS = 60_000

/** Tells the time on every full minute, however late it was started; the answer stops it. */
export function eachMinute(tell: (now: Date) => void): () => void {
  let timer: ReturnType<typeof setTimeout>
  const wait = () => {
    timer = setTimeout(
      () => {
        tell(new Date())
        wait()
      },
      MINUTE_MS - (Date.now() % MINUTE_MS),
    )
  }
  wait()
  return () => clearTimeout(timer)
}

const CLOCK: Intl.DateTimeFormatOptions = {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
}
const DAY: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }

export function formatMessageTime(date: Date | string) {
  const value = typeof date === 'string' ? new Date(date) : date
  return value.toLocaleTimeString('en-US', CLOCK)
}

/** `09:19:05`. */
export function formatTimeOfDay(date: Date) {
  return date.toLocaleTimeString('en-US', { ...CLOCK, second: '2-digit' })
}

/** `Dec 24, 2026, 09:19:05`, for the tooltip of an age. */
export function formatDateTime(date: Date | string) {
  const value = typeof date === 'string' ? new Date(date) : date
  return `${value.toLocaleDateString('en-US', DAY)}, ${formatTimeOfDay(value)}`
}

const AGE_STEPS = [
  { limit: 60_000, unit: 's', size: 1_000 },
  { limit: 3_600_000, unit: 'm', size: 60_000 },
  { limit: 86_400_000, unit: 'h', size: 3_600_000 },
] as const

/** Compact age for dense lists: `40s`, `18m`, `4h`, `2d`. */
export function formatAge(date: Date | string, now: Date = new Date()) {
  const value = typeof date === 'string' ? new Date(date) : date
  const elapsed = Math.max(0, now.getTime() - value.getTime())
  const step = AGE_STEPS.find((candidate) => elapsed < candidate.limit)
  if (!step) return `${Math.floor(elapsed / 86_400_000)}d`
  return `${Math.floor(elapsed / step.size)}${step.unit}`
}

const JUST_NOW_MS = 10_000

/** `formatAge` inside a sentence: `4m ago`, and `just now` where that would read `0s ago`. */
export function formatAgo(date: Date | string, now: Date = new Date()) {
  const value = typeof date === 'string' ? new Date(date) : date
  const isJustNow = now.getTime() - value.getTime() < JUST_NOW_MS
  return isJustNow ? 'just now' : `${formatAge(value, now)} ago`
}
