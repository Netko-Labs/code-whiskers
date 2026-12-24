import type { Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import type { TriageRecord } from '@/integrations/studio-api'
import type { ConsoleItemsResult, CountSource } from '../../shared/console-data'
import type {
  ConsoleNavItem,
  ConsoleNotification,
  ConsoleOrg,
  ConsoleNavGroup as NavGroup,
} from '../../shared/console-model'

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

export type NotificationsResult = {
  notes: ConsoleNotification[]
  unreadIds: Set<string>
}

export type OrgChoices = {
  choices: ConsoleOrg[]
  selected: ConsoleOrg
  shown: ConsoleOrg | undefined
  installUrl: string | null
}

export type UserMenuEntry = {
  label: string
  icon: Icon
  to: string
}

export type ClassNameProps = {
  className?: string
}

export type WorkspaceAvatarProps = {
  org: ConsoleOrg
}

export type NavProjects = {
  items: ConsoleNavItem[]
  total: number
}

export type NavSheetProps = {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

export type UserMenuProps = {
  /** The rail: the avatar alone, the menu opening to the side. */
  isCompact?: boolean
}

export type NavCountInputs = ConsoleItemsResult & {
  records: Map<string, TriageRecord>
  viewerId: string | undefined
}

export type NavCount = {
  key: string
  /** Until each of these has answered, the number is not known. */
  reads: CountSource[]
  value: number
  /** There may be more of them than were read. */
  isFloor?: boolean
}
