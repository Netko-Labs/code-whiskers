import {
  CursorSchema,
  type OverviewRange,
  TEST_EVENT_FINGERPRINT,
} from '@code-whiskers/whiskers-domain'
import { DAY_MS, MINUTE_MS } from '../../shared/time'
import {
  NEW_ISSUE_WINDOW_MS,
  OVERVIEW_WINDOWS,
  REGRESSED_WINDOW_MS,
  RETURNED_WINDOW_MS,
  SPIKE_BASELINE_HOURS,
  SPIKE_FACTOR,
  SPIKE_MIN_EVENTS,
  TREND_DAYS,
  UUID_PATTERN,
} from './constants'
import type { BadgeInput, BucketWindow, Cursor, IssueBadge, IssueRow } from './types'

/** Opaque to clients: base64url of `[sortValue, id]`. */
export function encodeCursor(value: string | number, id: string): string {
  return Buffer.from(JSON.stringify([value, id])).toString('base64url')
}

export function decodeCursor(cursor: string): Cursor | null {
  try {
    const parsed = CursorSchema.safeParse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')),
    )
    return parsed.success ? { value: parsed.data[0], id: parsed.data[1] } : null
  } catch {
    return null
  }
}

/**
 * Derived per read, never stored: each one is a window over time that would go stale. A test event
 * earns none: nobody has to look at it.
 */
export function badgesOf(input: BadgeInput, now: Date): IssueBadge[] {
  if (input.fingerprint === TEST_EVENT_FINGERPRINT) return []
  const badges: IssueBadge[] = []
  const age = (date: Date) => now.getTime() - date.getTime()
  if (age(input.firstSeen) < NEW_ISSUE_WINDOW_MS) badges.push('new')
  if (
    input.status === 'unresolved' &&
    input.regressedAt &&
    age(input.regressedAt) < REGRESSED_WINDOW_MS
  ) {
    badges.push('regressed')
  }
  const hourlyBaseline = input.previousWeekEvents / SPIKE_BASELINE_HOURS
  if (input.lastHourEvents > Math.max(SPIKE_MIN_EVENTS, SPIKE_FACTOR * hourlyBaseline)) {
    badges.push('spiking')
  }
  return badges
}

export function isReturnedIssue(
  { status, unarchivedAt }: Pick<IssueRow, 'status' | 'unarchivedAt'>,
  now: Date,
): boolean {
  if (status !== 'unresolved' || !unarchivedAt) return false
  return now.getTime() - unarchivedAt.getTime() < RETURNED_WINDOW_MS
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

/** Midnight UTC of the oldest of the trend's days; today is the last. */
export function trendStartOf(now: Date, days = TREND_DAYS): Date {
  return new Date(startOfUtcDay(now).getTime() - (days - 1) * DAY_MS)
}

/**
 * The buckets end with the one holding `now`; the oldest starts `length - 1` steps back. `offset`
 * minutes west of UTC line the steps up with the reader's midnight.
 */
export function bucketWindowOf(
  { stepMs, length }: Pick<BucketWindow, 'stepMs' | 'length'>,
  now: Date,
  offset = 0,
): BucketWindow {
  const shift = offset * MINUTE_MS
  const current = Math.floor((now.getTime() - shift) / stepMs) * stepMs + shift
  return { start: new Date(current - (length - 1) * stepMs), stepMs, length }
}

export function overviewWindowOf(range: OverviewRange, now: Date, offset = 0): BucketWindow {
  return bucketWindowOf(OVERVIEW_WINDOWS[range], now, offset)
}

/** Sparse `(bucket, count)` rows into a dense series; out-of-range buckets are dropped. */
export function denseSeries(length: number, rows: { bucket: number; count: number }[]): number[] {
  const series = new Array<number>(length).fill(0)
  for (const { bucket, count } of rows) {
    if (bucket >= 0 && bucket < length) series[bucket] = (series[bucket] ?? 0) + count
  }
  return series
}

/**
 * Ids that would make Postgres refuse the whole query are dropped. Asked for ids but none valid
 * is an empty list, not "no filter".
 */
export function uuidsOf(value: string | undefined): string[] | undefined {
  if (!value?.trim()) return undefined
  return value
    .split(',')
    .map((id) => id.trim())
    .filter((id) => UUID_PATTERN.test(id))
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value)
}
