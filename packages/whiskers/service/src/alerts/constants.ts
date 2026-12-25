import { HOUR_MS } from '../shared/time'
import type { AlertTrigger } from './types'

export const ALERT_INTERVAL_MS = 60_000
export const ALERT_FIRST_RUN_MS = 15_000
/** Event triggers never look further back than this, even after a long outage. */
export const ALERT_LOOKBACK_MS = 15 * 60_000
/** Rows committed just after the previous pass read; studio drops the repeats. */
export const ALERT_OVERLAP_MS = 30_000
export const ALERT_MAX_FIRINGS = 20
/** What studio stores of an alert; the services it goes to take less. */
export const ALERT_TITLE_MAX = 200
export const ALERT_TEXT_MAX = 2_000
/** What an issue is called when its error said nothing. */
export const NO_MESSAGE = 'No message'
/** `issue.last_seen` is stamped before the row lock, `event.received_at` after it. */
export const LAST_SEEN_SKEW_MS = 60_000
/** How many of a noisy project's issues its alert names. */
export const LOUDEST_ISSUES = 3

export const REVIEW_TRIGGERS = [
  'review_failed',
  'blocking_review',
  'needs_human',
  'mergeable',
] as const satisfies readonly AlertTrigger[]

export const PREVIEW_DAYS = 7
export const PREVIEW_ROW_CAP = 5_000
/** 28 bars over the week, the last one ending now. */
export const PREVIEW_STEP_MS = 6 * HOUR_MS
export const PREVIEW_RECENT = 3
export const PREVIEW_TITLE_MAX = 200
