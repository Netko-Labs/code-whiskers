import type { IssueSort, IssueStatusFilter } from '@/integrations/whiskers'

export const DEFAULT_STATUS: IssueStatusFilter = 'unresolved'
export const DEFAULT_SORT: IssueSort = 'last_seen'

/** The longest name studio saves a view under. */
export const VIEW_NAME_LIMIT = 80

/** Reading more than this to select it takes too long to be one click: a longer list goes in parts. */
export const SELECT_ALL_LIMIT = 1_000

/** Ties a focused or hovered row to its issue, for the keys that act on it. */
export const ISSUE_ID_ATTRIBUTE = 'data-issue-id'

/** Up to here a count is written out; past it the column has no room and nobody reads the units. */
export const EXACT_COUNT_LIMIT = 100_000
