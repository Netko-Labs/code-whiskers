import { cn } from '@code-whiskers/ui/lib/utils'
import { IconArrowRight } from '@tabler/icons-react'
import { createLink } from '@tanstack/react-router'
import { LINK_ARROW, WAY_ON, type WayAnchorProps } from './lib'

function WayAnchor({ children, className, ...props }: WayAnchorProps) {
  return (
    <a {...props} className={cn(WAY_ON, className)}>
      {children}
      <IconArrowRight className={LINK_ARROW} stroke={1.75} />
    </a>
  )
}

/** Stands alone, at the end of a heading or a list, and goes to the page with all of it. */
export const WayOn = createLink(WayAnchor)
