export const ISSUE_STATUSES = ['unresolved', 'resolved', 'archived'] as const
export const ISSUE_LIST_STATUSES = [...ISSUE_STATUSES, 'all'] as const
export const ISSUE_SORTS = ['last_seen', 'first_seen', 'events', 'users'] as const
export const ISSUE_BADGES = ['new', 'regressed', 'spiking'] as const
export const ISSUE_TRANSITIONS = ['regressed', 'unarchived'] as const
export const RESOLVE_MODES = ['now', 'next_release'] as const
export const HISTOGRAM_PERIODS = ['24h', '14d'] as const
export const OVERVIEW_RANGES = ['24h', '7d', '30d'] as const
export const MAX_LIFECYCLE_ISSUES = 100
export const MAX_ISSUE_PAGE = 100
export const DEFAULT_ISSUE_PAGE = 50
/** A release or an environment longer than this is a mistake, and too long for the index it is in. */
export const MAX_EVENT_NAME = 200
export const MAX_EVENT_LEVEL = 20
export const MAX_EVENT_ID = 200
