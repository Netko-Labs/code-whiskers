import { plural } from '../../../shared/issue-lifecycle'
import type { TimelineBucket, TimelineTick } from '../types'
import { TOOLTIP_ROWS } from '../values'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const DAY_TICK_EVERY = 5
const HOUR_TICK_EVERY = 6
/** On a phone a date is about three columns wide, so a later tick keeps its guide and no words. */
const LABEL_COLUMNS = 3

const HOUR = new Intl.DateTimeFormat(undefined, { hour: 'numeric' })
const DAY = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric' })
const DATE = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const FULL_DAY = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})
const FULL_HOURS = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
})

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
    if (stepMs >= DAY_MS) return DATE.format(middleOf(at, stepMs))
    return stepMs > HOUR_MS ? DAY.format(middleOf(at, stepMs)) : HOUR.format(at)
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
  if (stepMs >= DAY_MS) return FULL_DAY.format(middleOf(at, stepMs))
  return FULL_HOURS.formatRange(at, new Date(at.getTime() + stepMs))
}

export function bucketAt(fraction: number, length: number): number | null {
  if (length === 0) return null
  return Math.min(length - 1, Math.max(0, Math.floor(fraction * length)))
}

/** `undefined` leaves the key to the page. */
export function nextBucket(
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

/** The whole column in a sentence, for the slider's value text. */
export function describeBucket(bucket: TimelineBucket, stepMs: number): string {
  const parts = [
    plural(bucket.events, 'error'),
    bucket.newIssues > 0 && `${bucket.newIssues} new`,
    bucket.regressions > 0 && `${bucket.regressions} came back`,
    bucket.deploys.length > 0 && plural(bucket.deploys.length, 'deploy'),
    bucket.reviews > 0 && plural(bucket.reviews, 'review'),
    !!bucket.blockingReviews && `${bucket.blockingReviews} blocked`,
    bucket.failedReviews > 0 && `${bucket.failedReviews} failed`,
    bucket.firings.length > 0 && plural(bucket.firings.length, 'alert'),
  ].filter(Boolean)
  const names = bucket.open.slice(0, TOOLTIP_ROWS).map((item) => item.title)
  const stillOpen = names.length > 0 ? `. Still open: ${names.join('; ')}` : ''
  return `${bucketSpan(bucket, stepMs)}: ${parts.join(', ')}${stillOpen}`
}
