import { Tooltip, TooltipContent, TooltipTrigger } from '@code-whiskers/ui/components/tooltip'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconLayoutSidebarLeftExpand, IconMenu2, IconSearch } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { RAIL_ITEMS } from '../shared/console-data'
import { useConsoleStore } from '../use-console-store'
import { ConsoleNavSheet } from './console-nav-sheet'
import { ConsoleUserMenu } from './console-user-menu'
import { type ClassNameProps, OWN_ADDRESS, RAIL_BUTTON, useIsCurrent, useMoreSheet } from './lib'

/**
 * The folded sidebar: one icon per surface, labels in tooltips. Between `md` and `lg` it is the nav,
 * so a page without an icon of its own is under More, as on a phone.
 */
export function ConsoleRail({ className }: ClassNameProps) {
  const more = useMoreSheet()
  const isCurrent = useIsCurrent()

  return (
    <nav
      aria-label="Console"
      className={cn(
        'flex w-rail shrink-0 flex-col items-center gap-1 bg-sidebar py-2 text-sidebar-foreground max-md:hidden',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => useConsoleStore.getState().toggleNav()}
        aria-label="Expand sidebar"
        className={cn(RAIL_BUTTON, 'max-lg:hidden')}
      >
        <IconLayoutSidebarLeftExpand className="size-4" stroke={1.75} />
      </button>
      <button
        type="button"
        aria-label="Search"
        onClick={() => useConsoleStore.getState().setPaletteOpen(true)}
        className={RAIL_BUTTON}
      >
        <IconSearch className="size-4" stroke={1.75} />
      </button>
      <span className="my-1 h-px w-6 bg-border" />
      {RAIL_ITEMS.map((item) => (
        <Tooltip key={item.label}>
          <TooltipTrigger
            render={
              <Link
                to={item.to}
                params={item.params}
                activeOptions={OWN_ADDRESS}
                aria-current={isCurrent(item) ? 'page' : undefined}
                aria-label={item.label}
                className={RAIL_BUTTON}
              />
            }
          >
            <item.icon className="size-[18px]" stroke={1.75} />
          </TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      ))}
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              onClick={() => more.onOpenChange(true)}
              aria-haspopup="dialog"
              aria-expanded={more.isOpen}
              aria-current={RAIL_ITEMS.some(isCurrent) ? undefined : 'page'}
              aria-label="More"
              className={RAIL_BUTTON}
            />
          }
        >
          <IconMenu2 className="size-[18px]" stroke={1.75} />
        </TooltipTrigger>
        <TooltipContent side="right">More</TooltipContent>
      </Tooltip>
      <ConsoleNavSheet {...more} side="left" />
      <div className="mt-auto">
        <ConsoleUserMenu isCompact />
      </div>
    </nav>
  )
}
