import { LATEST_ISSUES_ONLY } from '../../shared/console-data'
import type { ConsoleOrg } from '../../shared/console-model'

export const NAV_ROW =
  'focus-ring group/nav flex h-[26px] min-w-0 items-center gap-2 rounded-md px-2 text-nav transition-colors duration-fast'
export const NAV_ROW_IDLE =
  'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
export const NAV_ROW_ACTIVE = 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
export const NAV_ICON =
  'size-3.5 shrink-0 text-muted-foreground transition-colors group-hover/nav:text-foreground group-data-[status=active]/nav:text-foreground'
export const NAV_GROUP_HEADER =
  'focus-ring group/header flex h-6 w-full items-center gap-1.5 rounded-md px-2 text-left font-medium text-2xs text-muted-foreground transition-colors hover:text-foreground'
export const NAV_ICON_BUTTON =
  'focus-ring flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground'
export const RAIL_BUTTON =
  'focus-ring relative flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-foreground'
export const NAV_TAB =
  'focus-ring-inset flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 font-medium text-2xs text-muted-foreground transition-colors data-[status=active]:text-foreground'
export const NAV_TAB_ICON = 'size-5'
export const MENU_ROW =
  'focus-ring flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-ui transition-colors hover:bg-surface-hover'

export const NAV_COLLAPSED_KEY = 'codewhiskers.nav.collapsed'
export const NOTIFICATION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000
export const MAX_NOTIFICATIONS = 10
/** While there is other news, yours take no more lines than this. */
export const OWN_NOTIFICATIONS = 5
export const QUIET_BELL =
  'Nothing needs you. New errors, blocked reviews, firing alerts and what is assigned to you show up here.'
export const QUIET_BELL_CUT = `Nothing recent needs you. ${LATEST_ISSUES_ONLY}`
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
