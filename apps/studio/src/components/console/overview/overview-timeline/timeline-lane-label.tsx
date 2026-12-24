import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import type { TimelineLaneLabelProps } from '../lib'

/** The lane's total, sitting on the evidence it was counted from, and the way to all of it. */
export function TimelineLaneLabel({ lane }: TimelineLaneLabelProps) {
  return (
    <Link
      to="/console/$section"
      params={{ section: lane.section }}
      className="group focus-ring flex min-w-0 max-w-full items-baseline gap-x-2 rounded-sm md:flex-col"
    >
      <span className="flex shrink-0 items-baseline gap-1.5">
        <span
          className={cn(
            'font-medium font-mono text-foreground tabular-nums',
            lane.key === 'errors' ? 'text-title max-md:text-ui' : 'text-ui',
          )}
        >
          {lane.total}
        </span>
        <span className="text-muted-foreground text-ui underline-offset-4 group-hover:text-foreground group-hover:underline">
          {lane.label}
        </span>
      </span>
      {lane.facts.length > 0 && (
        <span
          className={cn(
            'min-w-0 max-w-full truncate text-2xs',
            lane.isLoud ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {lane.facts.join(' · ')}
        </span>
      )}
    </Link>
  )
}
