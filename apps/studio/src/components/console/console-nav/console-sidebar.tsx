import { IconLayoutSidebarLeftCollapse } from '@tabler/icons-react'
import { useConsoleStore } from '../use-console-store'
import { ConsoleNavList } from './console-nav-list'
import { ConsoleSearchButton } from './console-search-button'
import { ConsoleUserMenu } from './console-user-menu'
import { ConsoleWorkspaceSwitcher } from './console-workspace-switcher'
import { NAV_ICON_BUTTON } from './lib'

/** Shares the canvas with the shell; the page sits beside it in an inset panel. */
export function ConsoleSidebar() {
  return (
    <nav
      aria-label="Console"
      className="flex w-sidebar shrink-0 animate-enter flex-col gap-2 bg-sidebar px-2 pt-2 pb-2 text-sidebar-foreground max-lg:hidden"
    >
      <div className="flex items-center gap-1">
        <ConsoleWorkspaceSwitcher />
        <button
          type="button"
          onClick={() => useConsoleStore.getState().toggleNav()}
          aria-label="Collapse sidebar"
          title="Collapse sidebar  ["
          className={NAV_ICON_BUTTON}
        >
          <IconLayoutSidebarLeftCollapse className="size-4" stroke={1.75} />
        </button>
      </div>

      <ConsoleSearchButton />

      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 py-1">
        <ConsoleNavList />
      </div>

      <ConsoleUserMenu />
    </nav>
  )
}
