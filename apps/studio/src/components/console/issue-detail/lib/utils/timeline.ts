import type { IssuePeriod, WhiskersIssueDetail } from '@/integrations/whiskers'
import { plural, shortRelease } from '../../../shared/issue-lifecycle'
import { levelTone } from '../../../shared/ring-state'
import type {
  AxisTick,
  IssueBucket,
  IssueMoment,
  IssueTimeline,
  MarkLabel,
  MomentKind,
} from '../types'
import { PERIOD_STEPS } from '../values'

/** Fewer columns than this cut a release's name to nothing. */
const MIN_LABEL_COLUMNS = 3

/** Read off the buckets: while another period loads, the numbers on screen are the old one's. */
export function periodOf(histogram: WhiskersIssueDetail['histogram']): IssuePeriod {
  const [first, second] = histogram
  const stepMs = first && second ? second.bucket.getTime() - first.bucket.getTime() : 0
  return stepMs === PERIOD_STEPS['24h'].stepMs ? '24h' : '14d'
}

const RESOLVED: MomentKind = {
  what: 'was resolved',
  ring: { state: 'closed', tone: 'resolved', label: 'Resolved' },
}

/** One clock for the issue's life: its events, the releases it was first seen in, what was decided. */
export function issueTimelineOf(detail: WhiskersIssueDetail, period: IssuePeriod): IssueTimeline {
  const { issue, histogram, releases } = detail
  const { stepMs } = PERIOD_STEPS[period]
  const start = histogram.at(0)?.bucket.getTime() ?? 0
  const columnOf = (at: Date | null) =>
    at === null ? -1 : Math.floor((at.getTime() - start) / stepMs)
  const isIn = (at: Date | null, index: number) => columnOf(at) === index
  const hasEventsAt = (at: Date | null) => (histogram[columnOf(at)]?.count ?? 0) > 0
  const tone = levelTone(issue.level)
  const oldestFirst = [...releases].sort((a, b) => a.firstSeen.getTime() - b.firstSeen.getTime())
  const cameBack: MomentKind = {
    what: 'came back',
    ring: { state: 'broken', tone, label: 'Came back' },
  }
  const moments = [
    { ...RESOLVED, at: issue.resolvedAt },
    { ...cameBack, at: issue.regressedAt },
  ]
  const buckets = histogram.map(
    ({ bucket, count }, index): IssueBucket => ({
      at: bucket,
      events: count,
      isTrouble: count > 0 && (isIn(issue.firstSeen, index) || isIn(issue.regressedAt, index)),
      releases: oldestFirst
        .filter(({ firstSeen }) => isIn(firstSeen, index))
        .map(({ name }) => name),
      moments: moments.filter((moment): moment is IssueMoment => isIn(moment.at, index)),
    }),
  )
  return {
    buckets,
    events: histogram.reduce((sum, { count }) => sum + count, 0),
    releases: releases.length,
    peak: Math.max(0, ...histogram.map(({ count }) => count)),
    trouble: troubleOf(hasEventsAt(issue.firstSeen), hasEventsAt(issue.regressedAt)),
    tone,
  }
}

function troubleOf(isBeginning: boolean, isReturn: boolean): string | null {
  if (isBeginning && isReturn) return 'Where it began and came back'
  if (isBeginning) return 'Where it began'
  return isReturn ? 'Where it came back' : null
}

/** Beside the mark, on the side with more room before the next one; null when neither has enough. */
export function markLabelOf(buckets: IssueBucket[], index: number): MarkLabel | null {
  const isMarked = (bucket: IssueBucket) => bucket.releases.length + bucket.moments.length > 0
  const isAfterMark = buckets.slice(0, index).some(isMarked)
  const after = buckets.findIndex((bucket, i) => i > index && isMarked(bucket))
  const right = (after === -1 ? buckets.length : after) - index - 1
  // A name between two marks belongs to the one on its left, so the right side has first call.
  const left = isAfterMark ? 0 : index
  const side = right >= Math.min(left, MIN_LABEL_COLUMNS * 2) ? 'right' : 'left'
  const columns = side === 'right' ? right : left
  return columns < MIN_LABEL_COLUMNS ? null : { side, columns }
}

const HOUR = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const WEEKDAY = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})

/**
 * Whiskers cuts days by today's clock offset, so before a clock change they start an hour off
 * midnight. Their middle is on the right day either way.
 */
const middleOf = (at: Date) => new Date(at.getTime() + PERIOD_STEPS['14d'].stepMs / 2)

/** The end of the axis is `now`, so a tick too close to it is left out. */
export function axisTicksOf(buckets: IssueBucket[], period: IssuePeriod): AxisTick[] {
  const { tickEvery } = PERIOD_STEPS[period]
  const labelOf = (at: Date) => (period === '24h' ? HOUR.format(at) : DAY.format(middleOf(at)))
  return buckets.flatMap(({ at }, index) =>
    index % tickEvery === 0 && index <= buckets.length - tickEvery
      ? [{ index, label: labelOf(at) }]
      : [],
  )
}

export function bucketName({ at }: IssueBucket, period: IssuePeriod): string {
  if (period === '14d') return WEEKDAY.format(middleOf(at))
  const end = new Date(at.getTime() + PERIOD_STEPS[period].stepMs)
  return `${DAY.format(at)}, ${HOUR.format(at)}–${HOUR.format(end)}`
}

/** The whole column in a sentence, for the slider's value text. */
export function describeBucket(bucket: IssueBucket, period: IssuePeriod): string {
  const { events, releases, moments } = bucket
  const parts = [
    plural(events, 'event'),
    ...releases.map((release) => `first seen in ${shortRelease(release)}`),
    ...moments.map(({ what }) => what),
  ]
  return `${bucketName(bucket, period)}: ${parts.join(', ')}`
}

export function columnAt(ratio: number, length: number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(ratio * length)))
}

/** Undefined for a key the axis has no use for; from nowhere, it starts at the newest column. */
export function columnAfter(
  active: number | null,
  key: string,
  length: number,
): number | undefined {
  const current = active ?? length
  if (key === 'ArrowLeft') return Math.max(0, current - 1)
  if (key === 'ArrowRight') return Math.min(length - 1, current + 1)
  if (key === 'Home') return 0
  return key === 'End' ? length - 1 : undefined
}
