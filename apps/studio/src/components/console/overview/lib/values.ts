import type { OverviewRange } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../shared/console-model'
import type { Outage } from '../../shared/outage'
import type { LaneKey, SignalGaps } from './types'

export const DEFAULT_RANGE: OverviewRange = '7d'

export const RANGE_OPTIONS: { value: OverviewRange; label: string; long: string }[] = [
  { value: '24h', label: '24h', long: 'Last 24 hours' },
  { value: '7d', label: '7d', long: 'Last 7 days' },
  { value: '30d', label: '30d', long: 'Last 30 days' },
]

export const QUEUE_LIMIT = 6
export const FEED_LIMIT = 12
export const TOOLTIP_ROWS = 3
/** Studio sends at most this many firings, newest first. */
export const FIRINGS_READ = 100

export const LANES: LaneKey[] = ['errors', 'deploys', 'reviews', 'alerts']

/** The inbox items that belong on a lane; nothing waits on a deploy. */
export const LANE_ITEM_KIND: Partial<Record<LaneKey, ConsoleItem['kind']>> = {
  errors: 'error',
  reviews: 'review',
  alerts: 'alert',
}

export const DOT_SIZES = [
  { upTo: 1, size: 'size-1' },
  { upTo: 3, size: 'size-1.5' },
  { upTo: Number.POSITIVE_INFINITY, size: 'size-2' },
]

export const BAR_FILL = {
  fresh: 'bg-severity-error',
  known: 'bg-foreground/40',
} as const

/** Singular, plural. */
export const ATTENTION_KINDS = {
  alert: ['firing alert', 'firing alerts'],
  regressed: ['regression', 'regressions'],
  returned: ['issue back from the archive', 'issues back from the archive'],
  spiking: ['spike', 'spikes'],
  blocked: ['blocked pull request', 'blocked pull requests'],
  person: ['pull request that needs a person', 'pull requests that need a person'],
  failed: ['failed review', 'failed reviews'],
  new: ['new issue', 'new issues'],
  log: ['noisy log pattern', 'noisy log patterns'],
} as const

export const QUIET_LINE =
  'No regressions, spikes, blocked pull requests or firing alerts. New ones land here first.'

export const NO_GAPS: SignalGaps = {
  missing: [],
  waiting: [],
  isRefused: false,
  cut: null,
  staleSince: null,
  outage: null,
}

/** For an operator, once waiting has not helped. */
export const OUTAGE_ADVICE: Partial<Record<Outage, string>> = {
  unreachable: 'If it stays silent, check WHISKERS_URL and the worker’s logs.',
  degraded: 'If it stays away, check the worker’s DATABASE_URL.',
}

/** How long a slow list may hold the headline before it speaks for the others. */
export const HEADLINE_HOLD_MS = 1_200

export const PERSON_VERBS: Record<string, string> = {
  resolved: 'resolved',
  unresolved: 'reopened',
  archived: 'archived',
  unarchived: 'brought back',
  commented: 'commented on',
  done: 'marked done',
  snoozed: 'snoozed',
  moved_back: 'moved back',
}

/** Whiskers' own lines lead with its ring, so they start at the verb. */
export const WHISKERS_VERBS: Record<string, string> = {
  resolved: 'Resolved',
  unresolved: 'Reopened',
  archived: 'Archived',
  unarchived: 'Brought back',
  regressed: 'Regressed',
}

export const REVIEW_VERBS = {
  approve: 'Approved',
  request_changes: 'Requested changes on',
  comment: 'Commented on',
  failed: 'Could not review',
} as const
