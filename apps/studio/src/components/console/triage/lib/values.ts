import type { EmptyCopy } from '@/components/shared/empty-state'
import type { ItemSource } from '../../shared/console-data'
import type { ConsoleItemKind, TriageBucket, TriageFilter } from '../../shared/console-model'
import type { RecencyGroup } from './types'

/** The kinds of the console's own lists, under their own names. */
export const KIND_TABS: { filter: TriageFilter; label: string }[] = [
  { filter: 'errors', label: 'Issues' },
  { filter: 'reviews', label: 'Pull requests' },
  { filter: 'logs', label: 'Logs' },
  { filter: 'alerts', label: 'Alerts' },
]

export const FILTER_KIND: Record<TriageFilter, ConsoleItemKind> = {
  errors: 'error',
  reviews: 'review',
  logs: 'log',
  alerts: 'alert',
}

export const FILTER_SOURCE: Record<TriageFilter, ItemSource> = {
  errors: 'issues',
  reviews: 'reviews',
  logs: 'logs',
  alerts: 'alerts',
}

/** One of what a tab holds, for "No issue matches". */
export const KIND_NOUN: Record<TriageFilter, string> = {
  errors: 'issue',
  reviews: 'pull request',
  logs: 'log pattern',
  alerts: 'alert',
}

/** The way to the page that has all of it, on enter. */
export const OPEN_LABEL: Record<ConsoleItemKind, string> = {
  error: 'Open the issue',
  review: 'Open the pull request',
  log: 'Open in Live logs',
  alert: 'Open the rule',
}

export const RECENCY_LABELS: Record<RecencyGroup, string> = {
  today: 'Today',
  week: 'This week',
  earlier: 'Earlier',
}

export const RECENCY_ORDER: RecencyGroup[] = ['today', 'week', 'earlier']

/** The keys of a list, and how far the ones that work from outside of it go. */
export const LIST_KEYS: Record<string, number> = {
  j: 1,
  k: -1,
  ArrowDown: 0,
  ArrowUp: 0,
  Home: 0,
  End: 0,
}

export const SEARCH_PLACEHOLDER = 'Title, project or #number…'

export const BUCKET_NOT_LOADED: Record<TriageBucket, string> = {
  inbox: 'The inbox did not load',
  assigned: 'What is assigned to you did not load',
  snoozed: 'What is snoozed did not load',
}

export const EMPTY_BUCKET: Record<TriageBucket, EmptyCopy> = {
  inbox: {
    title: 'Nothing needs you',
    description:
      'The mouse is asleep. New errors, blocked pull requests and firing alerts wake it.',
  },
  assigned: {
    title: 'Nothing assigned to you',
    description: 'What you take, or a teammate hands to you, stays here until it is done.',
  },
  snoozed: {
    title: 'Nothing snoozed',
    description: 'What anyone snoozes waits here until its time is up.',
  },
}

/** After "No issue", when one tab is empty, and after "Nothing recent", when not all was read. */
export const EMPTY_TAB: Record<TriageBucket, string> = {
  inbox: 'needs you',
  assigned: 'is assigned to you',
  snoozed: 'is snoozed',
}

export const EMPTY_DONE = {
  title: 'Nothing done in the last 7 days',
  description: 'What anyone resolves, archives or marks as done is listed here, with the way back.',
}

export const EMPTY_FRESH = {
  title: 'Nothing has arrived yet',
  description: 'New errors, blocked pull requests and firing alerts will land here.',
}

export const ONLY_LOADED = 'Only what is loaded was searched.'
export const UNDECIDED = 'They say what is assigned, snoozed and done.'

/** What each kind that comes back by itself is waiting for, once someone is through with it. */
export const RETURNS_WHEN = {
  review: 'It returns when Whiskers reviews the pull request again.',
  log: 'It returns when it is logged again.',
} as const
