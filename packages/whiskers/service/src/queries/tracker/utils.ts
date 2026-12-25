import { type OverviewRange, TEST_EVENT_FINGERPRINT } from '@code-whiskers/whiskers-domain'
import { MINUTE_MS } from '../../shared/time'
import {
  NEW_ISSUE_WINDOW_MS,
  OVERVIEW_WINDOWS,
  REGRESSED_WINDOW_MS,
  RETURNED_WINDOW_MS,
  SPIKE_BASELINE_HOURS,
  SPIKE_FACTOR,
  SPIKE_MIN_EVENTS,
} from './constants'
import type { BadgeInput, BucketWindow, IssueBadge, IssueRow } from './types'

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
