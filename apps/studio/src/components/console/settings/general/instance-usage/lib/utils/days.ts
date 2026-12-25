import { countOf, nounFor } from '@/components/shared/stats'
import type { UsageDay } from '@/integrations/whiskers'
import { formatCost } from '@/shared/format-cost'
import { formatDay, formatFullDay } from '@/shared/format-date'
import { TICK_EVERY_DAYS } from '../constants'
import type { UsageLaneSpec, UsageTick } from '../types'
import { USAGE_LANES } from '../values'

const dateOf = (day: string): Date => new Date(`${day}T00:00:00Z`)

/** The worker counts UTC days, so they are named in UTC wherever the reader sits. */
const shortDay = (day: string): string => formatDay(dateOf(day), 'UTC')
export const fullDay = (day: string): string => formatFullDay(dateOf(day), 'UTC')

export function ticksOf(days: Pick<UsageDay, 'day'>[]): UsageTick[] {
  return days.flatMap(({ day }, index) =>
    (days.length - 1 - index) % TICK_EVERY_DAYS === 0 ? [{ index, label: shortDay(day) }] : [],
  )
}

/** Each kind is counted from its own first day, so no single date holds for all of them. */
export function hasUncountedDays(days: UsageDay[]): boolean {
  return USAGE_LANES.some(
    ({ kind }) => days.some((day) => day[kind] === null) && days.some((day) => day[kind] !== null),
  )
}

/** What one lane says about one day: the number leads, and a day nobody counted has none. */
export function countOn({ kind, noun }: UsageLaneSpec, day: UsageDay): string {
  const count = day[kind]
  if (count === null) return `${nounFor(null, noun)} not counted`
  const cost = kind === 'reviews' && day.costUsd != null ? ` for ${formatCost(day.costUsd)}` : ''
  return `${countOf(count, noun)}${cost}`
}

/** One column in a sentence, for whoever cannot see it. */
export function describeDay(day: UsageDay, isToday: boolean): string {
  const counts = USAGE_LANES.map((lane) => countOn(lane, day))
  return `${fullDay(day.day)}${isToday ? ', so far' : ''}: ${counts.join(', ')}`
}
