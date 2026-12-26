import { countOf, formatInteger } from '@/components/shared/stats'
import type { AlertPreview } from '@/integrations/alerts-api'
import { formatMessageTime, formatWeekday, HOUR_MS } from '@/shared/format-date'
import type { Outage } from '../../../../shared/outage'
import { spellMinutes } from '../../../shared/rule-copy'
import type { DayTick, PreviewCount, PreviewedRule, WeekBucket, WeekHistory } from './types'
import { TICK_ROOM, UNIT_NOUN } from './values'

const totalText = ({ count: total, isCapped }: PreviewCount) =>
  `${isCapped ? 'at least ' : ''}${formatInteger(total)}`

/** "4 times", "at least 200 times", "once". */
export function timesText(preview: PreviewCount): string {
  return preview.count === 1 && !preview.isCapped ? 'once' : `${totalText(preview)} times`
}

/** The end of the list, where it names fewer than were counted: "The latest 3 of 9". */
export function latestText(shown: number, preview: PreviewCount): string | null {
  if (shown >= preview.count && !preview.isCapped) return null
  return `The latest ${shown} of ${totalText(preview)}`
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
  const [who, what] = triggers.includes('error_rate') ? ['project', 'error'] : ['issue', 'event']
  return `The busiest ${who} got ${countOf(peak, what)} in ${spellMinutes(windowMinutes)}.`
}

/** Studio keeps the rules; it asks the worker only about the projects that one names. */
export const isSavable = (rule: PreviewedRule, outage: Outage | null): boolean =>
  rule.projectIds.length === 0 && outage !== 'away'

/** The tallest column, with the hours it covers: a rule's own window is another one. */
export function peakText({ buckets, stepMs }: WeekHistory): string {
  const peak = Math.max(0, ...buckets.map((bucket) => bucket.volume))
  return `peak ${formatInteger(peak)} in ${stepMs / HOUR_MS}h`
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
    if (offset <= 1 - TICK_ROOM) ticks.push({ offset, label: formatWeekday(day) })
  }
  return ticks
}

/** One column read out: "Tue 12:00–18:00, 42 errors, would have fired twice". */
export function describeColumn(bucket: WeekBucket, { stepMs, unit }: WeekHistory): string {
  const end = new Date(bucket.at.getTime() + stepMs)
  const parts = [
    `${formatWeekday(bucket.at)} ${formatMessageTime(bucket.at)}–${formatMessageTime(end)}`,
    countOf(bucket.volume, UNIT_NOUN[unit]),
    bucket.firings > 0 && `fires ${timesText({ count: bucket.firings, isCapped: false })}`,
  ]
  return parts.filter(Boolean).join(' · ')
}
