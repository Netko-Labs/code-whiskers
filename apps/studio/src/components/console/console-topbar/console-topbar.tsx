import { IconChevronLeft, IconHelpCircle } from '@tabler/icons-react'
import { ConsoleNotifications } from '../console-nav'
import { OutageNote } from '../shared/outage'
import { useConsoleStore } from '../use-console-store'
import { ConsoleBreadcrumbs } from './console-breadcrumbs'
import { CrumbLink } from './crumb-link'
import { parentOf, TOPBAR_BUTTON, useBreadcrumbs } from './lib'

/** Stable across renders so each slot registers once, not on every paint. */
function registerActionsSlot(slot: HTMLDivElement | null): void {
  useConsoleStore.getState().setActionsSlot(slot)
}

function registerMetaSlot(slot: HTMLDivElement | null): void {
  useConsoleStore.getState().setMetaSlot(slot)
}

/** The page's one header: where you are, what it is called, how many, what you can do. */
export function ConsoleTopbar() {
  const crumbs = useBreadcrumbs()
  const parent = parentOf(crumbs)

  return (
    <header className="flex h-topbar shrink-0 items-center gap-2 border-border border-b pr-3 pl-gutter">
      {parent && (
        <CrumbLink
          crumb={parent}
          aria-label={`Back to ${parent.label}`}
          className="-ml-2 focus-ring tap-area flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground md:hidden"
        >
          <IconChevronLeft className="size-5" stroke={1.75} />
        </CrumbLink>
      )}
      <ConsoleBreadcrumbs crumbs={crumbs} />
      <div
        ref={registerMetaSlot}
        className="flex shrink-0 items-center gap-2 font-mono text-2xs text-muted-foreground tabular-nums"
      />
      <OutageNote />
      <div ref={registerActionsSlot} className="ml-auto flex shrink-0 items-center gap-1.5" />
      <ConsoleNotifications className="hover:bg-surface-hover" />
      <button
        type="button"
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts  ?"
        onClick={() => useConsoleStore.getState().setShortcutsOpen(true)}
        className={`${TOPBAR_BUTTON} max-md:hidden`}
      >
        <IconHelpCircle className="size-4" stroke={1.75} />
      </button>
    </header>
  )
}
