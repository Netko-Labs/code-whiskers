import type { FacetMenuProps } from '@/components/shared/toolbar'
import type { Member } from '@/integrations/studio-api'
import type {
  IssueListParams,
  IssueSort,
  IssueStatusFilter,
  WhiskersIssue,
  WhiskersProject,
} from '@/integrations/whiskers'
import type { ConsoleScope } from '../../shared/console-scope'
import type { AvatarSize } from '../../shared/console-ui'

/** Regressions is the issue list with one state picked, on an address of its own. */
export type IssueListKind = 'issues' | 'regressions'

/** The URL. A default is absent: unresolved issues, the last seen first. */
export type IssueSearch = {
  status?: IssueStatusFilter
  q?: string
  environment?: string
  release?: string
  /** Only the viewer's issues; spelled as on Pull requests. */
  mine?: '1'
  sort?: IssueSort
}

export type IssueSearchUpdate = (patch: Partial<IssueSearch>) => void

export type SavedIssueView = {
  kind: IssueListKind
  search: IssueSearch
}

export type IssueListPageProps = SavedIssueView

export type IssueTab = {
  label: string
  status: IssueStatusFilter
}

/** What the page has to say; only `rows` has a list. */
export type IssueListView =
  | 'rows'
  | 'loading'
  | 'failed'
  | 'no-projects'
  | 'out-of-reach'
  | 'no-matches'
  | 'silent'
  | 'empty'

export type IssueListFacts = {
  rowCount: number
  isPending: boolean
  isFailed: boolean
  isFiltered: boolean
  hasNoProjects: boolean
  /** The scope covers no project: none is linked to it, or the one it names was deleted. */
  isOutOfReach: boolean
  /** No project in view has ever sent an event. */
  isSilent: boolean
}

export type AssignedIds = {
  ids: string[] | undefined
  isPending: boolean
  isFailed: boolean
}

/** What an infinite query answers when it is asked for another page. */
export type IssuePagesRead = {
  data: { pages: { issues: WhiskersIssue[] }[] } | undefined
  hasNextPage: boolean
  isError: boolean
  fetchNextPage: () => Promise<IssuePagesRead>
}

export type LoadedIssues = {
  ids: string[]
  isComplete: boolean
}

export type IssueListState = {
  view: IssueListView
  /** Nothing ever arrived in this scope, so there is nothing to filter or to save. */
  isUnused: boolean
  rows: WhiskersIssue[]
  total: number
  params: IssueListParams
  scope: ConsoleScope
  /** Empty when one project is in view: every row would repeat it. */
  projectNames: Map<string, string>
  /** The projects in view, when none of them has ever sent an event. */
  silentProjects: WhiskersProject[]
  /** The rows answer the previous filter; the new answer is on its way. */
  isStale: boolean
  isRefreshFailed: boolean
  hasMore: boolean
  isLoadingMore: boolean
  isLoadMoreFailed: boolean
  loadMore: () => void
  /** Reads on until this many are there, or all of them, to select them at once. */
  loadUpTo: (count: number) => Promise<LoadedIssues>
  retry: () => void
}

/** The filters whose values come from the events themselves. */
type IssueFacet = 'environment' | 'release'

export type IssueFacetMenu = Pick<FacetMenuProps, 'label' | 'allLabel' | 'icon'> & {
  key: IssueFacet
}

export type FacetValues = {
  environments: string[]
  releases: string[]
}

/** `note` says why there is nothing to choose, while there is not. */
export type FilterOptions = Record<IssueFacet, { values: string[]; note: string | undefined }>

export type SelectionState = {
  ids: string[]
  anchor: string | null
}

/** `order` is the visible row order, so a shift-click range follows what the user sees. */
export type SelectionAction =
  | { kind: 'toggle'; id: string; isRange: boolean; order: string[] }
  | { kind: 'all'; ids: string[] }
  | { kind: 'set'; ids: string[] }
  | { kind: 'clear' }
  | { kind: 'keep'; ids: string[] }

export type IssueSelection = {
  ids: Set<string>
  /** Boxes show on every row: something is picked, or a finger asked to start picking. */
  isSelecting: boolean
  startSelecting: () => void
  toggle: (id: string, isRange: boolean) => void
  toggleAll: () => void
  set: (ids: string[]) => void
  clear: () => void
}

export type IssueListToolbarProps = {
  kind: IssueListKind
  search: IssueSearch
  update: IssueSearchUpdate
}

export type IssueListTopbarProps = SavedIssueView & {
  list: IssueListState
  selection: IssueSelection
}

export type IssueListHeaderProps = {
  sort: IssueSort
  selectedCount: number
  rowCount: number
  onToggleAll: () => void
}

export type IssueListBodyProps = {
  kind: IssueListKind
  search: IssueSearch
  update: IssueSearchUpdate
  list: IssueListState
  selection: IssueSelection
}

export type IssueListEmptyProps = Omit<IssueListBodyProps, 'selection'>

export type IssueListFooterProps = {
  kind: IssueListKind
  list: IssueListState
}

/** `null` when nobody has it; a member can be unknown until the member list has loaded. */
type IssueAssignee = Pick<Member, 'id' | 'name' | 'image'>

export type IssueAssigneeProps = {
  assignee: IssueAssignee | null
  size: AvatarSize
}

type AssigneeLookup = (issue: WhiskersIssue) => IssueAssignee | null

export type AssigneesState = {
  assigneeOf: AssigneeLookup
  /** Studio did not say who has what, so a row without a face means nothing. */
  isFailed: boolean
  retry: () => void
}

export type IssueRowProps = {
  issue: WhiskersIssue
  project: string | undefined
  assignee: IssueAssignee | null
  isChecked: boolean
  isSelecting: boolean
  onToggle: (id: string, isRange: boolean) => void
}

export type IssuePlaceProps = {
  culprit: string | null
  project: string | undefined
  /** When it came back, or what it waits for. */
  note: string | null
}

export type IssueRowSelectProps = Omit<IssueRowProps, 'project' | 'assignee'>

export type IssueBulkBarProps = {
  issues: WhiskersIssue[]
  list: IssueListState
  selection: IssueSelection
}

export type BulkMenu = 'archive' | 'snooze' | 'assign'

/** The picked issues each bulk action would change. */
export type BulkTargets = {
  resolve: WhiskersIssue[]
  archive: WhiskersIssue[]
  reopen: WhiskersIssue[]
}

/** Who has the picked issues: an id only when they all share it. */
export type SharedAssignee = {
  assigneeUserId: string | null
  canUnassign: boolean
}
