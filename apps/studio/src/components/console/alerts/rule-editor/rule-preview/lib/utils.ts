import type { AlertPreview } from '@/integrations/alerts-api'
import { spellMinutes } from '../../../shared/rule-copy'
import type { DayTick, PreviewedRule, WeekBucket, WeekHistory } from './types'
import { DAY_NAME, HOUR, HOUR_MS, TICK_ROOM, UNIT_NOUN } from './values'

const count = (amount: number, [one, many]: readonly [string, string]) =>
  `${amount.toLocaleString('en-US')} ${amount === 1 ? one : many}`

/** "4 times", "at least 200 times", "once". */
export function timesText({ count: total, isCapped }: Pick<AlertPreview, 'count' | 'isCapped'>) {
  if (total === 1 && !isCapped) return 'once'
  return `${isCapped ? 'at least ' : ''}${total.toLocaleString('en-US')} times`
}

export function volumeOf(history: WeekHistory): number {
  return history.buckets.reduce((sum, bucket) => sum + bucket.volume, 0)
}

/** A review has a project and nothing else to filter on. */
function isFiltered(rule: PreviewedRule, unit: WeekHistory['unit']): boolean {
  if (rule.projectIds.length > 0) return true
  return unit === 'events' && Boolean(rule.environment || rule.minLevel || rule.release)
}

/** Why a rule stayed quiet: nothing to look at, or a bar set higher than anything got. */
export function quietReason(
  { history, peak }: Pick<AlertPreview, 'history' | 'peak'>,
  rule: PreviewedRule,
): string | null {
  if (!history) return null
  if (volumeOf(history) === 0) {
    const [noun, verb] = history.unit === 'reviews' ? ['review', 'finished'] : ['error', 'arrived']
    return isFiltered(rule, history.unit)
      ? `No ${noun} matched in 7 days. If you expected some, check the filters.`
      : `No ${noun} ${verb} in 7 days.`
  }
  if (!peak) return null
  const { triggers, windowMinutes } = rule
  const [who, what] = triggers.includes('error_rate')
    ? (['project', ['error', 'errors']] as const)
    : (['issue', ['event', 'events']] as const)
  return `The busiest ${who} got ${count(peak, what)} in ${spellMinutes(windowMinutes)}.`
}

/** The tallest column, with the hours it covers: a rule's own window is another one. */
export function peakText({ buckets, stepMs }: WeekHistory): string {
  const peak = Math.max(0, ...buckets.map((bucket) => bucket.volume))
  return `peak ${peak.toLocaleString('en-US')} in ${stepMs / HOUR_MS} h`
}

/** The midnights the chart runs past, by the reader's clock. */
export function dayTicks({ buckets, stepMs }: WeekHistory): DayTick[] {
  const start = buckets[0]?.at.getTime()
  if (start === undefined) return []
  const span = buckets.length * stepMs
  const ticks: DayTick[] = []
  const day = new Date(start)
  day.setHours(24, 0, 0, 0)
  for (; day.getTime() < start + span; day.setDate(day.getDate() + 1)) {
    const offset = (day.getTime() - start) / span
    if (offset <= 1 - TICK_ROOM) ticks.push({ offset, label: DAY_NAME.format(day) })
  }
  return ticks
}

/** One column read out: "Tue 12:00–18:00, 42 errors, would have fired twice". */
export function describeColumn(bucket: WeekBucket, { stepMs, unit }: WeekHistory): string {
  const end = new Date(bucket.at.getTime() + stepMs)
  const parts = [
    `${DAY_NAME.format(bucket.at)} ${HOUR.format(bucket.at)}–${HOUR.format(end)}`,
    count(bucket.volume, UNIT_NOUN[unit]),
    bucket.firings > 0 && `fires ${timesText({ count: bucket.firings, isCapped: false })}`,
  ]
  return parts.filter(Boolean).join(' · ')
}

export function columnAt(fraction: number, length: number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(fraction * length)))
}
