import { cn } from '@code-whiskers/ui/lib/utils'
import type { StatusBadgeProps } from './lib'
import { SeverityDot } from './severity-dot'
import { StateRing } from './state-ring'

/** Brand rule: the color sits in the ring or dot, the text stays ink. */
export function StatusBadge({ tone, ring, isPulsing, children, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-5 max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-2 font-medium text-2xs text-foreground transition-colors',
        ring && 'pl-1.5',
        className,
      )}
    >
      {ring ? (
        <StateRing state={ring} tone={tone} size="sm" />
      ) : (
        <SeverityDot tone={tone} size="sm" isPulsing={isPulsing} />
      )}
      {typeof children === 'string' ? <span className="truncate">{children}</span> : children}
    </span>
  )
}
