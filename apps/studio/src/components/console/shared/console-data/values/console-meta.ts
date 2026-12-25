import type { Tone } from '@/components/shared/status'
import { ALERT_FIRINGS_KEY, ALERT_PREVIEW_KEY, ALERTS_KEY } from '@/integrations/alerts-api'
import type { IssueListParams } from '@/integrations/whiskers'
import type { ConsoleSeverity, TriageBucket } from '../../console-model'
import type { CountSource, ItemSource } from '../types'

export const TRIAGE_TITLES: Record<TriageBucket, { title: string; sub: string }> = {
  inbox: { title: 'Inbox', sub: 'what needs a human' },
  assigned: { title: 'Assigned to me', sub: 'you own these' },
  snoozed: { title: 'Snoozed', sub: 'back in the inbox when the snooze ends' },
}

/** The inbox's slice of issues: what still needs a human, newest activity first. */
export const INBOX_ISSUE_QUERY: IssueListParams = {
  status: 'unresolved',
  sort: 'last_seen',
  limit: 100,
}

export const REGRESSED_ISSUE_QUERY: IssueListParams = { ...INBOX_ISSUE_QUERY, isRegressed: true }
export const RETURNED_ISSUE_QUERY: IssueListParams = { ...INBOX_ISSUE_QUERY, isReturned: true }
export const NEWEST_ISSUE_QUERY: IssueListParams = { ...INBOX_ISSUE_QUERY, sort: 'first_seen' }

/** How long whiskers calls an issue new, regressed or back from the archive. */
export const ISSUE_BADGE_MS = 7 * 24 * 60 * 60 * 1000
/** A spike is counted over the last hour, so whatever spikes was seen in it. */
export const ISSUE_SPIKE_MS = 60 * 60 * 1000

/** As many ids as one request to the worker carries. */
export const OWNED_ISSUES_READ = 100

export const ITEM_SOURCES: ItemSource[] = ['issues', 'reviews', 'logs', 'alerts']

export const SOURCE_NAMES: Record<CountSource, string> = {
  issues: 'issues',
  reviews: 'reviews',
  logs: 'log patterns',
  alerts: 'alerts',
  decisions: 'decisions',
  projects: 'projects',
  viewer: 'your account',
}

/** Studio answers for alerts itself; the rest is the worker's. */
export const WORKER_SOURCES: ItemSource[] = ['issues', 'reviews', 'logs']

/** Studio answers these by the organizations someone is in: a sync changes them only with that list. */
export const READS_BY_ACCESS: ReadonlySet<unknown> = new Set([
  ALERTS_KEY,
  ALERT_FIRINGS_KEY,
  ALERT_PREVIEW_KEY,
  'instance',
  'integrations',
  'memory',
  'memory-activity',
  'saved-queries',
  'triage',
  'triage-activity',
  'triage-comments',
])

export const WORKER_SILENT = 'Whiskers is not answering'
export const LATEST_ISSUES_ONLY =
  'Only the latest issues were checked. Older ones are under Issues.'
export const DRAFT_HINT = 'Visible to your team · ⌘↵ to post'

export const SEVERITY_TONE: Record<ConsoleSeverity, Tone> = {
  critical: 'error',
  warning: 'warning',
  info: 'info',
  ok: 'resolved',
  idle: 'neutral',
}
