import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { formatInteger } from '@/components/shared/stats'
import { revealIn } from '@/shared/dom-events'
import { type PageTabProps, type PageTabsProps, SHORT_TAB, TABS_PLACEMENT } from './lib'

/** A shared link can open on a tab that a phone would leave past the edge. */
function keepInView(tab: HTMLElement | null): void {
  if (tab?.parentElement) revealIn(tab.parentElement, tab)
}

function PageTab({ item }: PageTabProps) {
  const tab = {
    ref: item.isActive ? keepInView : undefined,
    'aria-current': item.isActive ? ('page' as const) : undefined,
    className: cn(
      'focus-ring-inset relative flex shrink-0 items-center rounded-sm px-2 text-ui transition-colors',
      SHORT_TAB,
      item.isActive
        ? 'font-medium text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:animate-enter after:rounded-full after:bg-foreground'
        : 'text-muted-foreground hover:text-foreground',
    ),
    children: (
      <span className="flex items-baseline gap-1.5">
        {item.label}
        {item.count !== undefined && (
          <span className="font-mono text-2xs text-muted-foreground tabular-nums">
            {formatInteger(item.count)}
            {item.isFloor && '+'}
          </span>
        )}
      </span>
    ),
  }
  if (item.to) return <Link to={item.to} activeOptions={{ exact: true }} {...tab} />
  return <button type="button" onClick={item.onSelect} {...tab} />
}

/** One row at any width: what does not fit scrolls sideways in its own box. */
export function PageTabs({ items, label, placement = 'header', className }: PageTabsProps) {
  return (
    <nav
      aria-label={label}
      data-toolbar={placement === 'toolbar' ? 'tabs' : undefined}
      className={cn(
        'flex min-w-0 scroll-px-gutter items-stretch overflow-x-auto [scrollbar-width:none]',
        TABS_PLACEMENT[placement],
        className,
      )}
    >
      {items.map((item) => (
        <PageTab key={item.key} item={item} />
      ))}
    </nav>
  )
}
