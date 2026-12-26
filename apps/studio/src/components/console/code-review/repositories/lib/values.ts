import { DEFAULT_DOCS_PATHS } from '@code-whiskers/studio-domain'
import type { EmptyCopy } from '@/components/shared/empty-state'
import type { PathListCopy, PathListKey, RepositorySearch, RepositoryTab } from './types'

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

/** Below 64rem of its own width a row has no room for its settings: it opens them. */
export const WIDE_ONLY = '@max-5xl/list:hidden'
export const NARROW_ONLY = '@min-5xl/list:hidden'

/** Column widths, shared by the labels, the rows and their placeholders. */
export const COLUMN = {
  review: `w-28 shrink-0 ${WIDE_ONLY}`,
  reviews: `w-20 shrink-0 ${WIDE_ONLY}`,
  docs: `w-56 shrink-0 ${WIDE_ONLY}`,
  unreviewed: `w-44 shrink-0 ${WIDE_ONLY}`,
  merging: `w-26 shrink-0 ${WIDE_ONLY}`,
} as const

/** The editor of either list: from the start of the first one's column to the end of the row. */
export const UNDER_PATHS = 'ml-auto flex w-[528px] flex-col gap-4'

export const SETTING_WORDS = {
  reviews: { on: 'On', off: 'Paused' },
  docs: { on: 'Skipped', off: 'Read too' },
  merging: { on: 'Agents too', off: 'People only' },
} as const

/** In a sheet the switch stays beside its words, however long they are. */
export const SHEET_ROW = 'flex-row items-center justify-between gap-4'

const PATTERNS_HINT =
  'One pattern on each line. Without a slash it is the name of a file in any folder; ** reaches into every folder below, and ! in front takes files out again.'

/** The words around each list, and what it holds until somebody edits it. */
export const PATH_LIST: Record<PathListKey, PathListCopy> = {
  docsPaths: {
    what: 'counts as docs',
    hint: `${PATTERNS_HINT} With no pattern, nothing is skipped.`,
    none: 'No pattern',
    start: DEFAULT_DOCS_PATHS,
  },
  unreviewedPaths: {
    what: 'is not reviewed',
    hint: `${PATTERNS_HINT} Lock files, build output, generated and vendored code and binaries are never read, unless ! takes one back. A change counts from the next push, or from Re-run on a check.`,
    none: 'None',
    start: [],
  },
}

/** The patterns a row has room for: two, if they are no longer together than this. */
export const PATHS_SHOWN = 2
export const PATHS_ROOM = 19

export const SKELETON_NAMES = ['w-24', 'w-32', 'w-20', 'w-28', 'w-36'] as const
