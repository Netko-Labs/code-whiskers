import { cn } from '@code-whiskers/ui/lib/utils'
import { type DurationBarProps, durationMark } from './lib'

/** How long, on the page's one scale. The p95 rule runs down through every row. */
export function DurationBar({ durationMs, isFailed, scale, className }: DurationBarProps) {
  const { percent, isCut } = durationMark(durationMs, scale)

  return (
    <span aria-hidden className={cn('relative min-h-4 self-stretch', className)}>
      {scale.p95Ms !== null && (
        <span
          style={{ left: `${durationMark(scale.p95Ms, scale).percent}%` }}
          className="absolute inset-y-0 w-px bg-border @max-2xl/list:hidden"
        />
      )}
      <span
        style={{ width: `max(2px, ${percent}%)` }}
        className={cn(
          'absolute top-1/2 h-1.5 -translate-y-1/2 rounded-r-full',
          isFailed ? 'bg-severity-error' : 'bg-chart-1',
        )}
      />
      {isCut && (
        <span className="absolute top-1/2 right-2 h-3 w-[3px] -translate-y-1/2 -skew-x-12 bg-background" />
      )}
    </span>
  )
}
