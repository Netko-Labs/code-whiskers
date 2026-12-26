import type { ReactNode } from 'react'
import type { AlertRule } from '@/integrations/alerts-api'
import type { Member, TriageDecision, TriageItemRef } from '@/integrations/studio-api'
import type { WhiskersLogPattern } from '@/integrations/whiskers'
import type { BeyondIssues, CountSource, SourceState, Unanswered } from '../../shared/console-data'
import type {
  ConsoleItem,
  TriageBucket,
  TriageFilter,
  TriageStatus,
} from '../../shared/console-model'
import type { TriageSearch } from '../../shared/console-routing'
import type { ConsoleScope } from '../../shared/console-scope'
import type { ListWords } from '../../shared/list-search'

export type { TriageStatus }

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** An item was opened over the list, which is the page before it. */
    isOverList?: boolean
  }
}

/** What the address asks for; the words are read as they are typed. */
export type TriageRequest = {
  bucket: TriageBucket
  search: TriageSearch
  words: string
}

export type TriageEntry = {
  item: ConsoleItem
  status: TriageStatus
}

export type EntryRequest = {
  bucket: TriageBucket
  viewerId: string | undefined
}

/** What became of an entry whose row is gone. */
export type FollowedEntry = {
  entry: TriageEntry
  /** Its reader decided about it, so the next one may open. */
  isDealtWith: boolean
}

type FollowEntry = (entry: TriageEntry) => FollowedEntry

export type TriageRowEntry = TriageEntry & {
  isLeaving: boolean
}

export type LeavingRow = {
  entry: TriageEntry
  index: number
}

/** What is open, for which address of which list, as and where its row was last seen. */
export type SelectionAnchor = {
  view: string
  requestedId: string | undefined
  entry: TriageEntry
  index: number
}

/** What was open when its list was left, and the ids of that list from first to last. */
export type LeftSelection = {
  anchor: SelectionAnchor
  order: string[]
}

export type SelectionRequest = {
  entries: TriageEntry[]
  view: string
  requestedId: string | undefined
  /** Every list has answered, so what is not here is not anywhere. */
  isSettled: boolean
  follow: FollowEntry
}

/** What is open, and where in the list its row is, or was before it left. */
export type OpenPlace = {
  id: string | undefined
  place: number
}

export type TriageKeysInput = {
  entries: TriageEntry[]
  open: OpenPlace
  /** What is open, also when no row of the list is left for it. */
  selected: TriageEntry | undefined
}

export type Selection = {
  selected: TriageEntry | undefined
  place: number
}

/** Everything of the bucket, whatever tab is on. */
export type TriageEntries = {
  scope: ConsoleScope
  entries: TriageEntry[]
  follow: FollowEntry
  /** The issues the inbox has not read yet; none in the other lists. */
  beyond: BeyondIssues
  sources: Partial<Record<CountSource, SourceState>>
  /** Decisions about something the lists no longer have. */
  goneCount: number
  /** Something is listed or was decided, in whichever bucket: this instance is in use. */
  hasHistory: boolean
}

export type TriageCounts = {
  /** Per kind; one that is not here has nothing, or is not known. */
  kinds: Partial<Record<TriageFilter, { count: number; isFloor: boolean }>>
  /** Of what the tab and the words leave, and null until every list behind it has answered. */
  total: number | null
  /** The least it can be: "151+". */
  isFloor: boolean
}

/** What the lists and the address say by themselves. */
export type ListedTriage = {
  bucket: TriageBucket
  scope: ConsoleScope
  filter: TriageFilter | undefined
  /** It lists what was decided lately, not what waits. */
  isDone: boolean
  words: string
  /** Changes with what is listed and where, not with the words that narrow it. */
  view: string
  entries: TriageEntry[]
  counts: TriageCounts
  /** The lists behind it that gave no answer: without them `entries` is not all there is. */
  gaps: Unanswered<CountSource>
  beyond: BeyondIssues
  /** What the list leaves out, in sentences. */
  notes: string[]
  /** Everything answered, nothing in particular was asked for, and there is nothing. */
  isEmpty: boolean
}

export type SettledTriage = {
  /** Nothing is on its way that could change what the page says. */
  isSettled: boolean
  isEmpty: boolean
  /** It is empty because nothing was ever reviewed or sent here. */
  isFresh: boolean
}

export type TriageModel = ListedTriage &
  SettledTriage & {
    follow: FollowEntry
    retry: () => void
  }

/** Rewrites the address and leaves the rest of it alone; what was open is not in the next list. */
export type ShowTriage = (patch: Omit<TriageSearch, 'sel'>) => void

export type TriageViewProps = {
  bucket: TriageBucket
  search: TriageSearch
}

export type TriagePage = Selection & {
  model: TriageModel
  words: ListWords
  show: ShowTriage
  /** Back to the whole list, words and tab included. */
  clear: () => void
  /** From an item that covers the list, back to it. */
  uncover: () => void
  /** Also while what it shows is on its way. */
  isDetailOpen: boolean
}

export type TriageTopbarProps = {
  model: TriageModel
}

export type TriageToolbarProps = {
  model: TriageModel
  words: ListWords
  show: ShowTriage
}

export type TriageListProps = {
  model: TriageModel
  open: OpenPlace
  selected: TriageEntry | undefined
  /** On a phone it scrolls away with the rows. */
  toolbar: ReactNode
  onClear: () => void
}

export type TriageStepperProps = {
  entries: TriageEntry[]
  open: OpenPlace
}

export type TriageGroupsProps = {
  model: TriageModel
  selectedId: string | undefined
}

export type TriageRows = {
  rows: TriageRowEntry[]
  /** The second line of a row. */
  lineOf: (entry: TriageEntry) => string
  assigneeOf: (entry: TriageEntry) => Member | undefined
}

export type TriageRowProps = {
  bucket: TriageBucket
  entry: TriageRowEntry
  line: string
  assignee: Member | undefined
  isSelected: boolean
  /** Opening it covers the list, so Back has to bring the list back. */
  isCovering: boolean
}

export type TriageListFooterProps = {
  model: TriageModel
}

export type TriageEmptyProps = {
  model: TriageModel
  onClear: () => void
}

export type InboxZeroProps = {
  scope: ConsoleScope
  isFresh: boolean
}

export type TriageDetailProps = {
  entry: TriageEntry
}

/** What is decided, whatever it is about. */
export type Decision = Omit<TriageDecision, keyof TriageItemRef>

export type DecisionSubject = Pick<ConsoleItem, 'handle'> & {
  target: TriageItemRef
}

/** What the inbox can do to a review or a log pattern; issues and alerts bring their own actions. */
export type Decisions = {
  done: () => void
  /** Out of the done or snoozed ones; it waits again if there is still something to do. */
  putBack: () => void
  snooze: (ms: number) => void
  assignTo: (member: Member | null) => void
}

export type DetailMenu = 'assign' | 'snooze'

export type DecisionDetailProps = TriageDetailProps & {
  /** What its decisions and comments are kept under. */
  target: TriageItemRef
}

export type DecisionButtonsProps = TriageDetailProps & {
  actions: Decisions
}

export type PaneHeaderProps = TriageDetailProps & {
  description?: ReactNode
  /** Where it is from, before the way to its own page. */
  meta: ReactNode
  actions: ReactNode
}

export type ItemFactsProps = {
  item: ConsoleItem
}

export type AlertDetailProps = TriageDetailProps & {
  rule: AlertRule
}

export type LogDetailProps = {
  pattern: WhiskersLogPattern
}

export type LogHoursProps = {
  values: number[]
}

export type HourColumn = {
  count: number
  /** "13 to 14 hours ago: 12 lines" */
  label: string
}
