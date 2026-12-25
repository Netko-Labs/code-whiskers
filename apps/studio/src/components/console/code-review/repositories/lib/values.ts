import type { EmptyCopy } from '@/components/shared/empty-state'
import type { RepositorySearch, RepositoryTab } from './types'

/** Every key of the address: one that is not named would come back as it was typed. */
export const UNSET_SEARCH = {
  reviews: undefined,
  q: undefined,
} satisfies Record<keyof RepositorySearch, undefined>

export const REPOSITORY_TABS: { key: RepositoryTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'on', label: 'Reviews on' },
  { key: 'paused', label: 'Paused' },
]

export const EMPTY_TAB: Record<RepositoryTab, EmptyCopy> = {
  all: { title: 'No repositories', description: 'GitHub lists none for you.' },
  on: {
    title: 'Reviews are paused everywhere',
    description: 'Turn them on for a repository, and its next push is read.',
  },
  paused: {
    title: 'Nothing is paused',
    description: 'The pull requests of every repository here are reviewed.',
  },
}

/** Below 56rem of its own width a row has no room for its settings: it opens them. */
const WIDE_ONLY = '@max-4xl/list:hidden'

/** Column widths, shared by the labels, the rows and their placeholders. */
export const COLUMN = {
  review: `w-36 shrink-0 ${WIDE_ONLY}`,
  reviews: `w-24 shrink-0 ${WIDE_ONLY}`,
  docs: `w-64 shrink-0 ${WIDE_ONLY}`,
  merging: `w-28 shrink-0 ${WIDE_ONLY}`,
} as const

/** The editor of the docs paths: from the start of their column to the end of the row. */
export const UNDER_DOCS = 'ml-auto w-[380px]'

export const SETTING_WORDS = {
  reviews: { on: 'On', off: 'Paused' },
  docs: { on: 'Skipped', off: 'Read too' },
  merging: { on: 'Agents too', off: 'People only' },
} as const

/** In a sheet the switch stays beside its words, however long they are. */
export const SHEET_ROW = 'flex-row items-center justify-between gap-4'

export const DOCS_HINT =
  'One pattern on each line. Without a slash it is the name of a file in any folder; ** reaches into every folder below, and ! in front takes files out again. With no pattern, nothing is skipped.'

/** The patterns a row has room for. */
export const PATHS_SHOWN = 2

export const SKELETON_NAMES = ['w-24', 'w-32', 'w-20', 'w-28', 'w-36'] as const
