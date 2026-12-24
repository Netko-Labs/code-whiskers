import { IconServer2, IconTag } from '@tabler/icons-react'
import type { MenuOption } from '@/components/shared/toolbar'
import type { IssueSort, IssueStatusFilter } from '@/integrations/whiskers'
import type { IssueFacetMenu, IssueListKind, IssueSearch, IssueTab } from './types'

export const ISSUE_TABS: IssueTab[] = [
  { label: 'Unresolved', status: 'unresolved' },
  { label: 'Resolved', status: 'resolved' },
  { label: 'Archived', status: 'archived' },
  { label: 'All', status: 'all' },
]

/**
 * Every key the address can have, `tab` of older links too. The router lays a parsed search over the
 * address as it was typed, so a key that is not named comes back unread.
 */
export const UNSET_SEARCH = {
  status: undefined,
  q: undefined,
  environment: undefined,
  release: undefined,
  mine: undefined,
  sort: undefined,
  tab: undefined,
} satisfies Record<keyof IssueSearch | 'tab', undefined>

export const NO_ISSUE_FILTERS = {
  q: undefined,
  environment: undefined,
  release: undefined,
  mine: undefined,
} as const satisfies Partial<IssueSearch>

export const FACETS: IssueFacetMenu[] = [
  {
    key: 'environment',
    label: 'Environment',
    allLabel: 'All environments',
    icon: IconServer2,
  },
  { key: 'release', label: 'Release', allLabel: 'All releases', icon: IconTag },
]

export const SORT_OPTIONS: MenuOption<IssueSort>[] = [
  { value: 'last_seen', label: 'Last seen' },
  { value: 'first_seen', label: 'First seen' },
  { value: 'events', label: 'Most events' },
  { value: 'users', label: 'Most users' },
]

export const LIST_PATHS = {
  issues: '/console/issues',
  regressions: '/console/regressions',
} as const satisfies Record<IssueListKind, string>

export const LIST_NAMES: Record<IssueListKind, string> = {
  issues: 'Issues',
  regressions: 'Regressions',
}

export const STATUS_WORDS: Record<IssueStatusFilter, string> = {
  unresolved: 'unresolved',
  resolved: 'resolved',
  archived: 'archived',
  all: 'any status',
}

/** The columns after the title, shared by the labels, the rows and their skeleton. */
export const COLUMN = {
  trend: 'w-[84px] shrink-0 @max-4xl/list:hidden',
  events: 'w-14 shrink-0 text-right',
  users: 'w-12 shrink-0 text-right',
  lastSeen: 'w-16 shrink-0 text-right',
  firstSeen: 'w-16 shrink-0 text-right @max-3xl/list:hidden',
  assignee: 'flex w-5 shrink-0 justify-end',
} as const

export const EMPTY_COPY: Record<IssueStatusFilter, { title: string; description: string }> = {
  unresolved: {
    title: 'Nothing unresolved',
    description: 'New errors land here as they arrive.',
  },
  resolved: {
    title: 'Nothing resolved',
    description: 'Resolved issues stay here, and reopen if they happen again.',
  },
  archived: {
    title: 'Nothing archived',
    description: 'Archive what you can live with: it comes back when it grows, or never.',
  },
  all: { title: 'No issues', description: 'New errors land here as they arrive.' },
}

export const REGRESSIONS_EMPTY = {
  title: 'Nothing came back',
  description: 'No issue you resolved has happened again in the last 7 days.',
}

export const REGRESSIONS_NOTE =
  'Resolved, then seen again in the last 7 days. Older ones stay under Issues.'

export const ISSUES_NOTE: Record<IssueStatusFilter, string> = {
  unresolved: 'One row per error, however many events it has.',
  resolved: 'A resolved issue reopens when it happens again.',
  archived: 'An archived issue comes back when its condition is met.',
  all: 'One row per error, however many events it has.',
}

/** The column a sort reads, so its label can say so. */
export const SORTED_COLUMN: Record<IssueSort, keyof typeof COLUMN> = {
  last_seen: 'lastSeen',
  first_seen: 'firstSeen',
  events: 'events',
  users: 'users',
}

/** Title and culprit widths; varied, so the skeleton reads as text and not as a barcode. */
export const SKELETON_ROWS = [
  ['w-3/5', 'w-1/3'],
  ['w-1/2', 'w-2/5'],
  ['w-2/3', 'w-1/4'],
  ['w-2/5', 'w-1/3'],
  ['w-3/5', 'w-1/4'],
  ['w-1/2', 'w-1/3'],
  ['w-3/4', 'w-2/5'],
  ['w-2/5', 'w-1/4'],
] as const
