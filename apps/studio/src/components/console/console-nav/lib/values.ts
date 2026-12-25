import { IconKey, IconSettings, IconUserCircle } from '@tabler/icons-react'
import { DAY_MS } from '@/shared/format-date'
import type { ConsoleOrg } from '../../shared/console-model'
import type { UserMenuEntry } from './types'

export const NAV_ROW =
  'focus-ring group/nav flex h-[26px] pointer-coarse:h-10 min-w-0 items-center gap-2 rounded-md px-2 text-nav transition-colors duration-fast'
export const NAV_ROW_IDLE =
  'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
export const NAV_ROW_ACTIVE = 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
export const NAV_ICON =
  'size-3.5 shrink-0 text-muted-foreground transition-colors group-hover/nav:text-foreground group-aria-[current=page]/nav:text-foreground'
export const NAV_GROUP_HEADER =
  'focus-ring group/header flex h-6 pointer-coarse:h-10 w-full items-center gap-1.5 rounded-md px-2 text-left font-medium text-2xs text-muted-foreground transition-colors hover:text-foreground'
export const NAV_ICON_BUTTON =
  'focus-ring tap-area flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground'
export const RAIL_BUTTON =
  'focus-ring tap-area relative flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-foreground'
export const NAV_TAB =
  'focus-ring-inset flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap font-medium text-2xs text-muted-foreground transition-colors aria-[current=page]:text-foreground'
export const NAV_TAB_ICON = 'size-5'
export const NAV_SHEET = {
  bottom: 'max-h-[85dvh] rounded-t-xl pb-[calc(12px+env(safe-area-inset-bottom))]',
  left: 'data-[side=left]:w-72 pb-3',
} as const
export const MENU_ROW =
  'focus-ring flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-ui pointer-coarse:py-2.5 transition-colors hover:bg-surface-hover'

/** The switcher's own row, whatever it has to say. */
export const WORKSPACE_ROW =
  'flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 text-left font-medium text-nav pointer-coarse:h-10'
export const WORKSPACE_BUTTON = `${WORKSPACE_ROW} focus-ring transition-colors hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent`

/** The router marks a link on its own address; the rest of what a row stands for is `useIsCurrent`. */
export const OWN_ADDRESS = { exact: true, includeSearch: false } as const

export const NAV_COLLAPSED_KEY = 'codewhiskers.nav.collapsed'
export const OPENED_PROJECTS_KEY = 'codewhiskers.nav.projects'
export const NOTIFICATION_WINDOW_MS = 7 * DAY_MS
export const MAX_NOTIFICATIONS = 10
/** While there is other news, yours take no more lines than this. */
export const OWN_NOTIFICATIONS = 5
export const QUIET_BELL =
  'Nothing needs you. New errors, blocked pull requests, firing alerts and what is assigned to you show up here.'
export const MAX_NAV_PROJECTS = 6
export const PROJECTS_GROUP = 'Projects'

export const ALL_ORGANIZATIONS: ConsoleOrg = {
  login: '',
  isOrganization: true,
  name: 'All organizations',
  meta: '',
  mono: '∗',
  tint: '#e4e4e7',
}

export const USER_MENU: UserMenuEntry[] = [
  { label: 'Account', icon: IconUserCircle, to: '/console/settings/account' },
  { label: 'API keys', icon: IconKey, to: '/console/settings/api-keys' },
  { label: 'Settings', icon: IconSettings, to: '/console/settings/general' },
]
