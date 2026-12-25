import { countOf } from '@/components/shared/stats'
import {
  DAY_MS,
  formatDay,
  formatFullDay,
  formatMessageTime,
  formatWeekday,
  HOUR_MS,
} from '@/shared/format-date'
import type { TimelineBucket, TimelineTick } from '../types'
import { TOOLTIP_ROWS } from '../values'

const DAY_TICK_EVERY = 5
const HOUR_TICK_EVERY = 6
/** On a phone a date is about three columns wide, so a later tick keeps its guide and no words. */
const LABEL_COLUMNS = 3

/**
 * Buckets are whole steps back from now, so past a clock change they start an hour off midnight.
 * Their middle is on the right day either way.
 */
const middleOf = (at: Date, stepMs: number) => new Date(at.getTime() + stepMs / 2)

function startsDay(at: Date, stepMs: number): boolean {
  const before = new Date(at.getTime() - stepMs)
  return middleOf(at, stepMs).toDateString() !== middleOf(before, stepMs).toDateString()
}

/** Midnights on a week, every fifth day on a month, every sixth hour on a day. */
export function axisTicksOf(buckets: Pick<TimelineBucket, 'at'>[], stepMs: number): TimelineTick[] {
  const lastLabel = buckets.length - LABEL_COLUMNS
  const labelOf = (at: Date) => {
    const middle = middleOf(at, stepMs)
    if (stepMs >= DAY_MS) return formatDay(middle)
    return stepMs > HOUR_MS ? `${formatWeekday(middle)} ${middle.getDate()}` : formatMessageTime(at)
  }
  const isTick = (at: Date, index: number) => {
    if (stepMs >= DAY_MS) return index <= lastLabel && (lastLabel - index) % DAY_TICK_EVERY === 0
    return stepMs > HOUR_MS ? startsDay(at, stepMs) : at.getHours() % HOUR_TICK_EVERY === 0
  }
  return buckets.flatMap(({ at }, index) =>
    isTick(at, index) ? [{ index, label: index <= lastLabel ? labelOf(at) : null }] : [],
  )
}

export function bucketSpan({ at }: Pick<TimelineBucket, 'at'>, stepMs: number): string {
  if (stepMs >= DAY_MS) return formatFullDay(middleOf(at, stepMs))
  const end = new Date(at.getTime() + stepMs)
  return `${formatFullDay(at)}, ${formatMessageTime(at)}–${formatMessageTime(end)}`
}

/** The whole column in a sentence, for the slider's value text. */
export function describeBucket(bucket: TimelineBucket, stepMs: number): string {
  const parts = [
    countOf(bucket.events, 'error'),
    bucket.newIssues > 0 && `${bucket.newIssues} new`,
    bucket.regressions > 0 && `${bucket.regressions} came back`,
    bucket.deploys.length > 0 && countOf(bucket.deploys.length, 'deploy'),
    bucket.reviews > 0 && countOf(bucket.reviews, 'review'),
    !!bucket.blockingReviews && `${bucket.blockingReviews} needed changes`,
    bucket.failedReviews > 0 && `${bucket.failedReviews} failed`,
    bucket.firings.length > 0 && countOf(bucket.firings.length, 'alert'),
  ].filter(Boolean)
  const names = bucket.open.slice(0, TOOLTIP_ROWS).map((item) => item.title)
  const stillOpen = names.length > 0 ? `. Still open: ${names.join('; ')}` : ''
  return `${bucketSpan(bucket, stepMs)}: ${parts.join(', ')}${stillOpen}`
}
