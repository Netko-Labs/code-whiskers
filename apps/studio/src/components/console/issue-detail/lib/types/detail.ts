import type { Member, ResolveMode } from '@/integrations/studio-api'
import type {
  IssuePeriod,
  WhiskersEventDetail,
  WhiskersEventFrame,
  WhiskersIssue,
  WhiskersIssueDetail,
} from '@/integrations/whiskers'
import type { ArchiveChoice } from '../../../shared/issue-lifecycle'
import type { KeyedMenus } from '../../../shared/page-keys'
import type { EventChoice } from './event'
import type { RootCause } from './stack'

/** `missing` is an answer: there is no such thing. `failed` is none. */
export type ReadStatus = 'pending' | 'missing' | 'failed' | 'ready'

/** What a React Query result has to say about its read. */
export type ReadResult = {
  data: unknown
  error: Error | null
}

export type IssueDetailProps = {
  issueId: string
  /** The row the inbox already has, so the header paints before the detail arrives. */
  seed?: WhiskersIssue
}

export type IssuePageProps = {
  issueId: string
  /** From the address, so a link opens the event its sender was looking at. */
  eventId: string | null
  onEvent: (eventId: string | null) => void
}

export type IssueViewProps = {
  issueId: string
  seed?: WhiskersIssue
  /** Without one the view keeps its own. */
  eventChoice?: EventChoice
  /** The page of this issue rather than a pane beside a list: it owns the `h1` and the tab's title. */
  isPage?: boolean
}

export type IssueDetailState = {
  issue: WhiskersIssue | undefined
  detail: WhiskersIssueDetail | undefined
  status: ReadStatus
  period: IssuePeriod
  setPeriod: (period: IssuePeriod) => void
  retry: () => void
}

export type IssueUnavailableProps = {
  state: IssueDetailState
  isPage: boolean
}

export type IssueHeaderProps = {
  issue: WhiskersIssue
  event: WhiskersEventDetail | undefined
  isPage: boolean
}

export type IssuePlaceProps = {
  frame: WhiskersEventFrame | undefined
  culprit: string | null
}

export type IssueCauseProps = {
  cause: RootCause
}

export type IssueStandingProps = {
  issue: WhiskersIssue
}

export type IssueMetaProps = {
  issue: WhiskersIssue
  isPage: boolean
}

export type Standing = {
  /** Whether it is still happening, or what was decided about it. */
  lead: string
  /** Its first event is also its last. */
  isOnce: boolean
  /** One release from the first event to the last. */
  isOneRelease: boolean
}

export type IssueActionMenu = 'assign' | 'snooze' | 'archive'

export type IssueActionsState = {
  assigneeUserId: string | null
  /** Only once it is `ready` does no assignee mean that nobody has it. */
  assigneeStatus: ReadStatus
  retryAssignee: () => void
  resolve: (mode: ResolveMode) => void
  archive: (choice: ArchiveChoice) => void
  reopen: () => void
  assign: (member: Member | null) => void
  menuProps: KeyedMenus<IssueActionMenu>['menuProps']
}

export type IssueActionsProps = {
  issue: WhiskersIssue
  isPage: boolean
}

/** One of the parts that share the state of all of them. */
export type IssueActionsPartProps = {
  actions: IssueActionsState
}

/** What was done about it, with the menu that holds the rest: only the issue's page can delete it. */
export type IssueDecisionProps = IssueActionsPartProps & {
  onDelete?: () => void
}

export type IssueDeletion = {
  isAsking: boolean
  setAsking: (isAsking: boolean) => void
  isPending: boolean
  remove: () => void
}

export type IssueDeleteDialogProps = {
  issue: WhiskersIssue
  deletion: IssueDeletion
}

export type ReleaseLinkProps = {
  release: string
  projectId: string
  className?: string
}
