import { Sheet, SheetContent, SheetTitle } from '@code-whiskers/ui/components/sheet'
import { ConsoleNavList } from './console-nav-list'
import { ConsoleSearchButton } from './console-search-button'
import { ConsoleUserMenu } from './console-user-menu'
import { ConsoleWorkspaceSwitcher } from './console-workspace-switcher'
import type { NavSheetProps } from './lib'

/** The whole sidebar, from the bottom edge. */
export function ConsoleNavSheet({ isOpen, onOpenChange }: NavSheetProps) {
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="max-h-[85dvh] gap-3 rounded-t-xl bg-sidebar px-3 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] text-sidebar-foreground"
      >
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="flex shrink-0">
          <ConsoleWorkspaceSwitcher />
        </div>
        <div onClickCapture={() => onOpenChange(false)}>
          <ConsoleSearchButton />
        </div>
        <div className="-mx-1.5 min-h-0 flex-1 overflow-y-auto px-1.5 [&_a]:h-10 [&_a]:text-ui">
          <ConsoleNavList />
        </div>
        <div className="shrink-0">
          <ConsoleUserMenu />
        </div>
      </SheetContent>
    </Sheet>
  )
}
