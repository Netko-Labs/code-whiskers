import { ALERT_FIRINGS_KEY, ALERT_PREVIEW_KEY, ALERTS_KEY } from '@/integrations/alerts-api'
import type { TriageItemKind } from '@/integrations/studio-api'
import type { IssueListParams } from '@/integrations/whiskers'
import { DAY_MS, MINUTE_MS } from '@/shared/format-date'
import type { TriageBucket } from '../../console-model'
import type { CountSource, ItemSource } from '../types'

export const TRIAGE_TITLES: Record<TriageBucket, string> = {
  inbox: 'Inbox',
  assigned: 'Assigned to me',
  snoozed: 'Snoozed',
}

/** What waits for a person, the one seen last first; the worker decides, and says how many there are. */
export const WAITING_ISSUE_QUERY: IssueListParams = {
  status: 'unresolved',
  sort: 'last_seen',
  isWaiting: true,
}

/** Those of them that somebody was done with before. */
export const REGRESSED_ISSUE_QUERY: IssueListParams = { ...WAITING_ISSUE_QUERY, isRegressed: true }

/**
 * An hour that passes is announced by nobody, yet it ends a spike and "14 lines this hour": what the
 * worker judged by the clock is read again this often.
 */
export const CLOCK_REFRESH_MS = 5 * MINUTE_MS

const ITEM_SOURCES: ItemSource[] = ['issues', 'reviews', 'logs', 'alerts']

/**
 * What is assigned or snoozed is asked for by itself, so those buckets don't lean on what waits. An
 * alert is neither: it has its own switch.
 */
export const BUCKET_SOURCES: Record<TriageBucket, CountSource[]> = {
  inbox: ITEM_SOURCES,
  assigned: ['held', 'heldReviews', 'logs'],
  snoozed: ['held', 'heldReviews', 'logs'],
}

/** The list that has the rest of what is asked for by itself. */
export const LIST_OF_HELD: Partial<Record<CountSource, ItemSource>> = {
  held: 'issues',
  heldReviews: 'reviews',
}

/** `owner/repo#number`, all the worker takes for the name of a pull request. */
export const PULL_REQUEST_REF = /^[\w.-]+\/[\w.-]+#\d{1,9}$/

/** How many the viewer was done with are looked at again, in case they moved since. */
export const DONE_PULLS_HELD = 50

/** As many shapes as the worker answers with. */
export const LOG_PATTERNS_READ = 50

/** How far back "Show done" looks, and how many decisions of that time it lists. */
export const DONE_WINDOW_MS = 7 * DAY_MS
export const DONE_READ = 200

/** The list that has what a decision is about. */
export const DONE_SOURCE: Record<TriageItemKind, ItemSource> = {
  issue: 'issues',
  review: 'reviews',
  finding: 'reviews',
  log: 'logs',
}

export const SOURCE_NAMES: Record<CountSource, string> = {
  issues: 'issues',
  held: 'assigned and snoozed issues',
  heldReviews: 'assigned and snoozed pull requests',
  reviews: 'reviews',
  logs: 'log patterns',
  alerts: 'alerts',
  decisions: 'decisions',
  projects: 'projects',
  viewer: 'your account',
}

/** What to say of a list that goes on past what was read, without a number for the rest. */
export const CUT_NOTES: Partial<Record<CountSource, string>> = {
  issues: 'Only the issues seen last were read.',
  reviews: 'Only the pull requests that moved last were read.',
  heldReviews: 'Only the pull requests that moved last were read.',
  logs: 'Only the log patterns seen last were read.',
  decisions: `Only the last ${DONE_READ} decisions are listed.`,
}

/** Studio answers for alerts itself; the rest is the worker's. */
export const WORKER_SOURCES: ItemSource[] = ['issues', 'reviews', 'logs']

/**
 * Studio answers these by the organizations someone is in, or for the person alone: a sync changes
 * them only with that list, if at all.
 */
export const READS_BY_ACCESS: ReadonlySet<unknown> = new Set([
  ALERTS_KEY,
  ALERT_FIRINGS_KEY,
  ALERT_PREVIEW_KEY,
  'instance',
  'integrations',
  'keys',
  'memory',
  'memory-activity',
  'saved-queries',
  'triage',
  'triage-activity',
])

export const WORKER_SILENT = 'Whiskers is not answering'
export const DRAFT_HINT = 'Visible to your team · ⌘↵ to post'
