import { PAGE_GROUND } from '@/shared/dom-events'
import { CommandPalette } from '../command-palette'
import { ConsoleRail, ConsoleSidebar, ConsoleTabBar } from '../console-nav'
import { ConsoleTopbar } from '../console-topbar'
import { OutageNote, OutageReason } from '../shared/outage'
import { PAGE_BODY_ID } from '../shared/page-focus'
import { ShortcutsSheet } from '../shortcuts-sheet'
import { useConsoleStore } from '../use-console-store'
import { ConsoleToast } from './console-toast'
import { type ConsoleShellProps, useShellEffects } from './lib'
import { SkipLink } from './skip-link'
import { ThemeColor } from './theme-color'

/**
 * Sidebar on the canvas, the page in an inset panel beside it. Below `lg` the rail is the nav;
 * below `md` the page fills the screen and the nav is a tab bar under it.
 * Only the page body carries the `page` view-transition name, so route changes leave chrome still.
 * The name also cuts it off from what is behind it: without the panel's ground of its own, the blur
 * of a sticky bar inside has nothing opaque to blur and the rows under it stay readable.
 */
export function ConsoleShell({ children }: ConsoleShellProps) {
  const isNavCollapsed = useConsoleStore((s) => s.isNavCollapsed)
  useShellEffects()

  return (
    <OutageReason>
      <ThemeColor />
      <div className="flex h-dvh overflow-hidden bg-canvas font-sans text-foreground max-md:flex-col">
        <SkipLink />
        {isNavCollapsed ? (
          <ConsoleRail />
        ) : (
          <>
            <ConsoleSidebar />
            <ConsoleRail className="lg:hidden" />
          </>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col py-2 pr-2 max-md:p-0">
          <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-panel max-md:rounded-none max-md:border-0 max-md:shadow-none">
            <ConsoleTopbar />
            <div
              id={PAGE_BODY_ID}
              {...{ [PAGE_GROUND]: '' }}
              tabIndex={-1}
              className="relative flex min-h-0 min-w-0 flex-1 rounded-[inherit] bg-background outline-none [view-transition-name:page]"
            >
              {children}
            </div>
            <ConsoleToast />
          </main>
        </div>
        <OutageNote isStrip />
        <ConsoleTabBar />
        <CommandPalette />
        <ShortcutsSheet />
      </div>
    </OutageReason>
  )
}
