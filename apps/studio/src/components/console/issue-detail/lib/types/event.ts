import type { ReactNode } from 'react'
import type { Tone } from '@/components/shared/status'
import type {
  WhiskersEventDetail,
  WhiskersEventRequest,
  WhiskersIssue,
  WhiskersIssueEventSummary,
} from '@/integrations/whiskers'
import type { ReadStatus } from './detail'

/** The URL of an issue: without an event it shows the newest. */
export type IssueEventSearch = {
  event?: string
}

/** A row id, `oldest`, or null for the newest there was when the page opened. */
export type EventChoice = {
  eventId: string | null
  pick: (eventId: string | null) => void
}

export type IssueEventState = {
  event: WhiskersEventDetail | undefined
  status: ReadStatus
  /** Asked for as the newest, not by its id: only then does `missing` mean that none is stored. */
  isLatestAsked: boolean
  /** Another event is on its way while this one is still on screen. */
  isStepping: boolean
  /** Null at either end. */
  goOlder: (() => void) | null
  goNewer: (() => void) | null
  goTo: (eventId: string | null) => void
  retry: () => void
}

/** The event to read: a row id, `oldest`, or `latest`. */
export type AskedEvent = Pick<IssueEventState, 'isLatestAsked'> & {
  askedId: string
}

export type IssueEventsState = {
  events: WhiskersIssueEventSummary[]
  total: number | null
  status: 'pending' | 'failed' | 'ready'
  hasMore: boolean
  isLoadingMore: boolean
  isMoreFailed: boolean
  loadMore: () => void
  retry: () => void
}

export type IssueEventProps = {
  issue: WhiskersIssue
  state: IssueEventState
}

export type EventBarProps = {
  issue: WhiskersIssue
  state: IssueEventState
}

export type EventStepsProps = {
  state: IssueEventState
}

export type EventPickerProps = {
  issue: WhiskersIssue
  currentId: string | null
  onPick: (eventId: string | null) => void
}

export type EventPickerRowProps = {
  issue: WhiskersIssue
  event: WhiskersIssueEventSummary
  isCurrent: boolean
  onPick: (eventId: string) => void
}

export type EventProps = {
  event: WhiskersEventDetail
}

export type EventEvidenceProps = {
  event: WhiskersEventDetail
  /** Dimmed while the next one is on its way. */
  isStale: boolean
}

export type CrumbView = {
  category: string
  message: string
  tone: Tone
  offset: string
  clock: string
}

export type CrumbRowProps = {
  crumb: CrumbView
  /** The event itself, where the trail ends. */
  isEnd?: boolean
}

export type EventLogLine = WhiskersEventDetail['logs'][number]

/** How many lines are folded away on either side of the ones shown. */
export type LogStretch = {
  earlier: number
  later: number
}

export type EventLogRowProps = {
  line: EventLogLine
  error: Date
}

export type ShowMoreProps = {
  count: number
  /** What they are to the ones shown, as in "Show 12 earlier". */
  what: 'earlier' | 'later' | 'more' | 'more frames'
  onShow: () => void
  className?: string
}

export type LongTextProps = {
  children: string
  /** Lines shown before it folds. */
  lines?: 3 | 6
  className?: string
}

export type WrappedNameProps = {
  name: string
}

export type EventRequestProps = {
  request: WhiskersEventRequest
}

/** A group as the SDK sent it. */
export type FactValues = Record<string, unknown>

/** One name and its value, as text. */
export type Fact = {
  label: string
  value: string
}

export type FactGroup = {
  key: string
  title: string
  facts: Fact[]
}

/** What the SDK reports about the machine: one line until somebody asks. */
export type MachineGroup = FactGroup & { summary: string }

export type FactGroupProps = {
  group: FactGroup
}

export type FactGridProps = {
  groups: FactGroup[]
  children?: ReactNode
}

export type FactRowsProps = {
  facts: Fact[]
}

export type MachineFactsProps = {
  groups: MachineGroup[]
}

export type MachineRowProps = {
  group: MachineGroup
}
