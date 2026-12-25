import type { EmptyCopy } from '@/components/shared/empty-state'
import type { PullRequestBand, PullRequestState } from '@/integrations/whiskers'
import type { PullRequestSearch } from './types'

/**
 * Every key the address can have, those of older links too. The router lays a parsed search over the
 * address as it was typed, so a key that is not named comes back unread.
 */
export const UNSET_SEARCH = {
  state: undefined,
  q: undefined,
  mine: undefined,
  repo: undefined,
  verdict: undefined,
  sort: undefined,
} satisfies Record<keyof PullRequestSearch | 'repo' | 'verdict' | 'sort', undefined>

export const NO_FILTERS = { q: undefined, mine: undefined } satisfies Partial<PullRequestSearch>

export const PULL_REQUEST_TABS: { state: PullRequestState; label: string }[] = [
  { state: 'open', label: 'Open' },
  { state: 'merged', label: 'Merged' },
  { state: 'closed', label: 'Closed' },
]

/** In the order the worker sends them: who has to act comes first. */
export const BANDS: { key: PullRequestBand; label: string }[] = [
  { key: 'needs_you', label: 'Needs you' },
  { key: 'in_loop', label: 'In the loop' },
  { key: 'ready', label: 'Ready to merge' },
  { key: 'unread', label: 'Not reviewed' },
]

export const EMPTY_TAB: Record<PullRequestState, EmptyCopy> = {
  open: {
    title: 'Nothing open',
    description: 'A new pull request is listed as soon as it is opened.',
  },
  merged: {
    title: 'Nothing merged yet',
    description: 'A pull request moves here once it is merged.',
  },
  closed: {
    title: 'Nothing closed',
    description: 'A pull request that is closed without merging ends up here.',
  },
}

/** What there is to know at the end of a list that is all there. */
export const LIST_NOTE: Record<PullRequestState, string> = {
  open: 'Whiskers reads every push on its own, wherever reviews are on.',
  merged: 'Findings that were left when a pull request merged stay on its page.',
  closed: 'Closed without merging. One that is reopened goes back to Open.',
}

/** Title and quiet line; varied, so the skeleton reads as text. */
export const SKELETON_ROWS = [
  ['w-3/5', 'w-2/5'],
  ['w-2/5', 'w-1/3'],
  ['w-1/2', 'w-2/5'],
  ['w-3/4', 'w-1/3'],
  ['w-2/5', 'w-1/4'],
  ['w-3/5', 'w-1/3'],
] as const

/** The columns after the title, shared by the rows and their skeleton. The rounds have room for five. */
export const COLUMN = {
  words: 'w-34 shrink-0',
  rounds: 'flex w-[76px] shrink-0 items-center',
  age: 'w-9 shrink-0 text-right',
} as const
