import { IconMenu2 } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { TAB_ITEMS } from '../shared/console-data'
import { ConsoleNavSheet } from './console-nav-sheet'
import {
  countFor,
  NAV_TAB,
  NAV_TAB_ICON,
  OWN_ADDRESS,
  useIsCurrent,
  useMoreSheet,
  useNavCounts,
} from './lib'

/** Below `md` the nav sits under the thumb. A page without a tab of its own was under More. */
export function ConsoleTabBar() {
  const more = useMoreSheet()
  const counts = useNavCounts()
  const isCurrent = useIsCurrent()

  return (
    <nav
      aria-label="Console"
      className="flex shrink-0 border-border border-t bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {TAB_ITEMS.map((item) => {
        const count = countFor(counts, item)
        return (
          <Link
            key={item.label}
            to={item.to}
            params={item.params}
            activeOptions={OWN_ADDRESS}
            aria-current={isCurrent(item) ? 'page' : undefined}
            className={NAV_TAB}
          >
            <span className="relative">
              <item.icon className={NAV_TAB_ICON} stroke={1.75} />
              {count && item.label === 'Inbox' && (
                <span className="-top-1 absolute left-3.5 rounded-full bg-foreground px-1 font-medium font-mono text-[10px] text-background leading-4 tabular-nums">
                  {count}
                </span>
              )}
            </span>
            {item.label}
          </Link>
        )
      })}
      <button
        type="button"
        onClick={() => more.onOpenChange(true)}
        aria-haspopup="dialog"
        aria-expanded={more.isOpen}
        aria-current={TAB_ITEMS.some(isCurrent) ? undefined : 'page'}
        className={NAV_TAB}
      >
        <IconMenu2 className={NAV_TAB_ICON} stroke={1.75} />
        More
      </button>
      <ConsoleNavSheet {...more} />
    </nav>
  )
}
