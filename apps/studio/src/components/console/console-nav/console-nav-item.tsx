import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import {
  type ConsoleNavItemProps,
  NAV_ICON,
  NAV_ROW,
  NAV_ROW_ACTIVE,
  NAV_ROW_IDLE,
  OWN_ADDRESS,
  useIsCurrent,
} from './lib'

export function ConsoleNavItem({ item, count }: ConsoleNavItemProps) {
  const isCurrent = useIsCurrent()(item)
  const Icon = item.icon

  return (
    <Link
      to={item.to}
      params={item.params}
      activeOptions={OWN_ADDRESS}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(NAV_ROW, isCurrent ? NAV_ROW_ACTIVE : NAV_ROW_IDLE)}
    >
      <Icon className={NAV_ICON} stroke={1.75} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {count && (
        <span className="animate-enter font-mono text-2xs text-muted-foreground tabular-nums">
          {count}
        </span>
      )}
    </Link>
  )
}
