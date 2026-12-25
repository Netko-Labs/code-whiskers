import { IconArrowRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import type { NotificationMoreProps } from './lib'

/** The bell speaks for every project, so a scope kept from the page underneath would hide some. */
export function NotificationMore({ bucket, onLeave, children }: NotificationMoreProps) {
  return (
    <Link
      to="/console/triage/$bucket"
      params={{ bucket }}
      search={{ scope: undefined }}
      onClick={onLeave}
      className="focus-ring tap-area flex items-center gap-1 rounded-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      {children}
      <IconArrowRight className="size-3" stroke={1.75} />
    </Link>
  )
}
