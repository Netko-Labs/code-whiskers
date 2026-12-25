import { Sheet, SheetContent, SheetTitle } from '@code-whiskers/ui/components/sheet'
import { cn } from '@code-whiskers/ui/lib/utils'
import { ConsoleNavList } from './console-nav-list'
import { ConsoleSearchButton } from './console-search-button'
import { ConsoleUserMenu } from './console-user-menu'
import { ConsoleWorkspaceSwitcher } from './console-workspace-switcher'
import { NAV_SHEET, type NavSheetProps } from './lib'

/** The whole sidebar, for a window without room for it. */
export function ConsoleNavSheet({ isOpen, onOpenChange, side = 'bottom' }: NavSheetProps) {
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        showCloseButton={false}
        className={cn('gap-3 bg-sidebar px-3 pt-3 text-sidebar-foreground', NAV_SHEET[side])}
      >
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="flex shrink-0">
          <ConsoleWorkspaceSwitcher />
        </div>
        <div onClickCapture={() => onOpenChange(false)}>
          <ConsoleSearchButton />
        </div>
        <div
          className={cn(
            '-mx-1.5 min-h-0 flex-1 overflow-y-auto px-1.5',
            side === 'bottom' && '[&_a]:h-10 [&_a]:text-ui',
          )}
        >
          <ConsoleNavList />
        </div>
        <div className="shrink-0">
          <ConsoleUserMenu />
        </div>
      </SheetContent>
    </Sheet>
  )
}
