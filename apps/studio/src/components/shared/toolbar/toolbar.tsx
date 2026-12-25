import { cn } from '@code-whiskers/ui/lib/utils'
import { TOOLBAR_NARROW, TOOLBAR_NARROW_MENU, type ToolbarProps } from './lib'

/**
 * One row under the top bar: scope, tabs, filters, then search, sort and range on the right. In a
 * narrow page the parts take their own places: scope, search and sort on the first line, the filters
 * and the range on the next, the tabs on the hairline. On a phone it scrolls away with the list.
 */
export function Toolbar({ children, className }: ToolbarProps) {
  return (
    <div
      role="toolbar"
      className={cn(
        '@container/toolbar sticky top-0 z-10 flex min-h-[45px] shrink-0 flex-wrap items-center gap-2 border-border border-b bg-background/90 px-gutter py-2 backdrop-blur-sm max-md:static',
        TOOLBAR_NARROW,
        TOOLBAR_NARROW_MENU,
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Between the filters and the search, which stands on the right. */
export function ToolbarSpacer() {
  return <span aria-hidden className="flex-1 @max-2xl/toolbar:hidden" />
}
