import type { MenuOption } from '@/components/shared/toolbar'
import { type PullRequestState, REVIEW_LIST_LIMIT } from '@/integrations/whiskers'
import type { PullRequestSort } from './types'

export const PULL_REQUEST_SORTS: MenuOption<PullRequestSort>[] = [
  { value: 'activity', label: 'Last activity' },
  { value: 'blockers', label: 'Most blockers' },
  { value: 'findings', label: 'Most findings' },
  { value: 'pushes', label: 'Most pushes' },
]

export const SORT_VALUES: PullRequestSort[] = ['activity', 'blockers', 'findings', 'pushes']

export const STATE_LABEL: Record<PullRequestState, string> = {
  open: 'Open',
  merged: 'Merged',
  closed: 'Closed',
}

export const STATE_ORDER: PullRequestState[] = ['open', 'merged', 'closed']

export const TRUNCATED_NOTE = `Read from the newest ${REVIEW_LIST_LIMIT} reviews; older pull requests are not listed`

export const LIST_SEPARATOR = ','
