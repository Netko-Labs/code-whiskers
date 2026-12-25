import type { RefObject } from 'react'
import type { Repository, RepositoryChange } from '@/integrations/studio-api'
import type { WhiskersReview } from '@/integrations/whiskers'
import type { ConsoleScope } from '../../../shared/console-scope'
import type { DialogSubject } from '../../../shared/form-dialog'

export type RepositoryTab = 'all' | 'on' | 'paused'

export type RepositorySearch = {
  /** The tab, when it is not All. */
  reviews?: Exclude<RepositoryTab, 'all'>
  q?: string
}

/** Studio's repository with the newest review the worker has of it. */
export type RepositoryEntry = {
  repository: Repository
  slug: string
  /** `null` when it was never reviewed; missing while nobody could say. */
  lastReview?: WhiskersReview | null
}

export type RepositoryGroup = {
  owner: string
  entries: RepositoryEntry[]
}

export type RepositoryFilter = {
  tab: RepositoryTab
  query: string
}

export type RepositoryFilterState = RepositoryFilter & {
  openTab: (tab: RepositoryTab) => void
  setQuery: (query: string) => void
}

export type RepositoryListView =
  | 'loading'
  | 'failed'
  | 'no-organization'
  | 'none-given'
  | 'empty-scope'
  | 'no-matches'
  | 'empty-tab'
  | 'rows'

export type RepositoryListInput = {
  shown: number
  /** Missing until the repositories are read. */
  total: number | undefined
  /** Whichever of the two is missing did not load. */
  isFailed: boolean
  isSearched: boolean
  /** There are repositories, and none in the organization picked. */
  isScopeEmpty: boolean
  /** Missing until the organizations are read: only they say why there is no repository. */
  hasOrganization: boolean | undefined
}

export type RepositoryListState = {
  view: RepositoryListView
  scope: ConsoleScope
  groups: RepositoryGroup[]
  /** Every repository, whatever the tab and the search leave of them. */
  entries: RepositoryEntry[]
  /** By tab, before the search. Missing while the page loads, and when it did not. */
  counts: Record<RepositoryTab, number> | undefined
  isRefreshFailed: boolean
  /** Whether the worker said when each was last reviewed. */
  reviews: 'pending' | 'failed' | 'ready'
  retry: () => void
}

/** Whether it was saved. A refused change is taken back and said on its own. */
export type RepositoryChanger = (
  repository: Repository,
  change: RepositoryChange,
) => Promise<boolean>

export type RepositoriesPageProps = {
  search: RepositorySearch
}

export type RepositoriesBodyProps = RepositoryFilter & {
  list: RepositoryListState
  installUrl: string | undefined
  onTab: (tab: RepositoryTab) => void
  onClear: () => void
}

export type RepositoryListProps = {
  list: RepositoryListState
}

export type RepositoryRowProps = {
  entry: RepositoryEntry
  isReviewPending: boolean
  onChange: RepositoryChanger
  /** Opens the settings where a row has no room for them. */
  onOpen: () => void
}

export type RepositorySheetProps = Pick<DialogSubject<number>, 'isOpen' | 'close'> & {
  entry: RepositoryEntry | undefined
  onChange: RepositoryChanger
}

export type SheetSettingsProps = {
  entry: RepositoryEntry
  onChange: RepositoryChanger
}

export type LastReviewProps = {
  lastReview: RepositoryEntry['lastReview']
  isPending: boolean
}

export type SettingSwitchProps = {
  /** What it switches and where, for whoever does not see the column. */
  label: string
  /** What it does right now. */
  words: string
  isOn: boolean
  onSwitch: (isOn: boolean) => void
}

export type DocsPathsEditor = {
  opener: RefObject<HTMLButtonElement | null>
  isEditing: boolean
  toggle: () => void
  close: () => void
}

export type DocsPathsProps = {
  repository: Repository
  editor: DocsPathsEditor
  className?: string
}

export type DocsPathsDraftInput = {
  repository: Repository
  onChange: RepositoryChanger
  onClose: () => void
}

export type DocsPathsFormProps = DocsPathsDraftInput & {
  /** The line it opens under has said it. */
  isLabelHidden?: boolean
}

export type DocsPathsDraft = {
  text: string
  setText: (text: string) => void
  /** What studio would refuse, once somebody tried to save it. */
  problem: string | undefined
  isSaving: boolean
  isDefault: boolean
  reset: () => void
  save: () => Promise<void>
}
