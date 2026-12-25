import type { Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import type { TriageRecord } from '@/integrations/studio-api'
import type {
  ConsoleItemsResult,
  CountSource,
  OrganizationsResult,
} from '../../shared/console-data'
import type {
  ConsoleNavItem,
  ConsoleOrg,
  ConsolePath,
  ConsoleNavGroup as NavGroup,
  TriageBucket,
} from '../../shared/console-model'
import type { ConsoleScope } from '../../shared/console-scope'
import type { RingSpec } from '../../shared/ring-state'

export type ConsoleNavItemProps = {
  item: ConsoleNavItem
  count: string
}

export type ConsoleNavGroupProps = {
  group: NavGroup
  counts: Record<string, string>
  isCollapsed: boolean
  onToggle: () => void
  /** A small icon button on the header row, e.g. "new project". */
  action?: ReactNode
}

export type CollapsedGroups = {
  collapsed: ReadonlySet<string>
  toggle: (label: string) => void
}

/** The page that holds exactly this item, never "the inbox" and whatever is first in it. */
export type NoteTarget =
  | { kind: 'issue'; issueId: string }
  | { kind: 'review'; reviewId: string }
  | { kind: 'rule'; ruleId: string }
  | { kind: 'bucket'; bucket: TriageBucket; itemId: string }

export type Note = {
  id: string
  /** What happened to it. Read marks go on the news, so an item is unread again when it has some. */
  news: string[]
  target: NoteTarget
  ring: RingSpec
  title: string
  reason: string
  at: Date
}

/** Whose bell it is, and what it rings for: everything, or one organization. */
export type NoteReader = {
  viewerId: string | undefined
  scope: ConsoleScope
  /** Issues that wait in the inbox beyond those that were read. */
  unread: number
}

export type Bell = {
  notes: Note[]
  /** In the inbox, but not among the notes. */
  moreInInbox: number
  /** Assigned to the viewer, but not among the notes. */
  moreAssigned: number
}

export type NotificationsResult = Bell & {
  /** What was left out of a list that goes on, so there may be more in the inbox. */
  cut: string | null
  unreadIds: Set<string>
  isLoading: boolean
  /** What did not load and what that means here; null when the bell speaks for everything. */
  gap: string | null
  retry: () => void
}

export type NotificationRowProps = {
  note: Note
  isUnread: boolean
  onOpen: () => void
}

export type NotificationListProps = {
  notifications: NotificationsResult
  onLeave: () => void
}

export type NotificationMoreProps = {
  bucket: TriageBucket
  onLeave: () => void
  children: ReactNode
}

export type OrgChoices = Pick<OrganizationsResult, 'status'> & {
  choices: ConsoleOrg[]
  /** What the console shows now: one organization, or all of them. */
  current: ConsoleOrg
  installUrl: string | null
  pick: (org: ConsoleOrg) => void
  retry: () => void
}

export type UserMenuEntry = {
  label: string
  icon: Icon
  to: ConsolePath
}

export type ClassNameProps = {
  className?: string
}

export type WorkspaceMenuProps = Pick<OrgChoices, 'choices' | 'current' | 'installUrl' | 'pick'>

export type WorkspaceAvatarProps = {
  org: ConsoleOrg
}

export type NavSheetProps = {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** The edge the navigation is on: under the thumb, or the rail's. */
  side?: 'bottom' | 'left'
}

export type UserMenuProps = {
  /** The rail: the avatar alone, the menu opening to the side. */
  isCompact?: boolean
}

export type NavCountInputs = ConsoleItemsResult & {
  records: Map<string, TriageRecord>
  viewerId: string | undefined
  /** What the console shows now; the numbers are of the same. */
  scope: ConsoleScope
}

export type NavCount = {
  path: string
  /** Until each of these has answered, the number is not known. */
  reads: CountSource[]
  value: number
  /** There may be more of them than were read, for another reason than a list that was cut. */
  isFloor?: boolean
}
