import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS } from '../../shared/time'

export const HEARTBEAT_INTERVAL_MS = 30 * SECOND_MS
/** Six beats missed: the process is gone, not slow. */
export const LOST_AFTER_MS = 3 * MINUTE_MS
export const SWEEP_INTERVAL_MS = 30 * SECOND_MS
/**
 * How long a worker that stops lets what is on its way to GitHub get there: Octokit sends one write
 * a second, and a verdict takes several. Coolify gives a container 30 seconds to stop.
 */
export const POSTING_PATIENCE_MS = 20 * SECOND_MS
/** And then to tell those whose request it leaves unanswered. */
export const CUT_OFF_PATIENCE_MS = 5 * SECOND_MS
/**
 * When the lowest layer of a stack is merged, GitHub gives the next one its new base branch at once
 * and pushes it, rebased, four to six seconds later. Not at all, if that leaves conflicts.
 */
export const REBASE_PATIENCE_MS = MINUTE_MS
/** A push whose review stopped its worker this often is not tried again. */
export const MAX_RESTARTS = 2

export const RECONCILE_INTERVAL_MS = 5 * MINUTE_MS
export const FIRST_RECONCILE_DELAY_MS = MINUTE_MS
export const RECONCILE_BATCH = 25
/** GitHub speaks up on every change, so an open pull request this quiet may have missed one. */
export const SILENT_AFTER_MS = DAY_MS
/** How long a pull request GitHub gave no answer about makes room for the others. */
export const RECONCILE_BACKOFF_MS = 6 * HOUR_MS
/** How far back a worker looks for checks that one before it left open. */
export const LEFT_OPEN_LOOKBACK_MS = 15 * MINUTE_MS
/** By then whoever dropped a push has finished its check, or is gone. */
export const LEFT_OPEN_AFTER_MS = MINUTE_MS

export const REDELIVERY_INTERVAL_MS = 2 * MINUTE_MS
/** Long enough after a boot for the requests a deploy cut off to be listed as failed. */
export const FIRST_REDELIVERY_DELAY_MS = MINUTE_MS
/** The wait before an event is asked for again; it doubles with every attempt that fails. */
export const REDELIVERY_BACKOFF_MS = MINUTE_MS
/** GitHub keeps deliveries for three days. */
export const DELIVERY_LOOKBACK_MS = 3 * DAY_MS
/** A slow delivery is listed late, under the time it began. */
export const DELIVERY_OVERLAP_MS = 5 * MINUTE_MS
export const MAX_DELIVERY_PAGES = 20
export const MAX_REDELIVERIES_PER_PASS = 20

/**
 * What is worth asking for again: pushes, a pull request's state, mentions, re-runs, the commits of
 * a merge queue, installs.
 */
export const REDELIVERED_ACTIONS: Readonly<Record<string, readonly string[]>> = {
  pull_request: [
    'opened',
    'synchronize',
    'reopened',
    'ready_for_review',
    'closed',
    'converted_to_draft',
    'edited',
    'stacked',
  ],
  issue_comment: ['created'],
  pull_request_review_comment: ['created'],
  pull_request_review_thread: ['resolved', 'unresolved'],
  check_run: ['rerequested'],
  check_suite: ['rerequested'],
  merge_group: ['checks_requested'],
  installation: ['created', 'deleted'],
}
