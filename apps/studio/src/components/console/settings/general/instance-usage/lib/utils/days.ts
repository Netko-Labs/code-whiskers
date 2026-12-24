import type { UsageDay } from '@/integrations/whiskers'
import { formatCost } from '@/shared/format-cost'
import { TICK_EVERY_DAYS } from '../constants'
import type { UsageLaneSpec, UsageTick } from '../types'
import { USAGE_LANES } from '../values'

/** The worker counts UTC days, so they are named in UTC wherever the reader sits. */
const SHORT = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const FULL = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

const dateOf = (day: string): Date => new Date(`${day}T00:00:00Z`)

const shortDay = (day: string): string => SHORT.format(dateOf(day))
export const fullDay = (day: string): string => FULL.format(dateOf(day))

export function ticksOf(days: Pick<UsageDay, 'day'>[]): UsageTick[] {
  return days.flatMap(({ day }, index) =>
    (days.length - 1 - index) % TICK_EVERY_DAYS === 0 ? [{ index, label: shortDay(day) }] : [],
  )
}

/** `fraction` runs 0 to 1 across the chart; past either end is the last column on that side. */
export function columnAt(fraction: number, length: number): number | null {
  return length === 0 ? null : Math.min(length - 1, Math.max(0, Math.floor(fraction * length)))
}

/** `undefined` leaves the key to the page. */
export function nextColumn(
  active: number | null,
  key: string,
  length: number,
): number | null | undefined {
  if (key === 'Escape') return null
  if (length === 0) return undefined
  const from = active ?? length
  if (key === 'ArrowLeft') return Math.max(0, from - 1)
  if (key === 'ArrowRight') return Math.min(length - 1, from + 1)
  if (key === 'Home') return 0
  return key === 'End' ? length - 1 : undefined
}

/** Each kind is counted from its own first day, so no single date holds for all of them. */
export function hasUncountedDays(days: UsageDay[]): boolean {
  return USAGE_LANES.some(
    ({ kind }) => days.some((day) => day[kind] === null) && days.some((day) => day[kind] !== null),
  )
}

/** What one lane says about one day: the number leads, and a day nobody counted has none. */
export function countOn({ kind, nouns: [one, many] }: UsageLaneSpec, day: UsageDay): string {
  const count = day[kind]
  if (count === null) return `${many} not counted`
  const cost = kind === 'reviews' && day.costUsd != null ? ` for ${formatCost(day.costUsd)}` : ''
  return `${count.toLocaleString()} ${count === 1 ? one : many}${cost}`
}

/** One column in a sentence, for whoever cannot see it. */
export function describeDay(day: UsageDay, isToday: boolean): string {
  const counts = USAGE_LANES.map((lane) => countOn(lane, day))
  return `${fullDay(day.day)}${isToday ? ', so far' : ''}: ${counts.join(', ')}`
}
