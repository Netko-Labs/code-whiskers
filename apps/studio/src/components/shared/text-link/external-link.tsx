import { cn } from '@code-whiskers/ui/lib/utils'
import { IconArrowUpRight } from '@tabler/icons-react'
import { type ExternalLinkProps, LINK_ARROW } from './lib'

/** Leaves CodeWhiskers, usually for GitHub; always a new tab. */
export function ExternalLink({ href, children, className }: ExternalLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(
        'focus-ring tap-area inline-flex items-center gap-0.5 rounded-sm text-foreground underline-offset-4 hover:underline',
        className,
      )}
    >
      {children}
      <IconArrowUpRight className={cn(LINK_ARROW, 'text-muted-foreground')} stroke={1.75} />
    </a>
  )
}
