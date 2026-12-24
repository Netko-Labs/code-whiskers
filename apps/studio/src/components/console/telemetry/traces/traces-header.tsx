import { cn } from '@code-whiskers/ui/lib/utils'
import { durationMark, TRACE_GRID, type TraceRowProps } from './lib'

/** Names the columns, and the rule that runs through the bars under it. */
export function TracesHeader({ scale }: Pick<TraceRowProps, 'scale'>) {
  return (
    <div
      aria-hidden
      className={cn(
        'h-8 border-border border-b text-2xs text-muted-foreground @max-2xl/list:hidden',
        TRACE_GRID,
      )}
    >
      <span>Trace</span>
      <span />
      <span className="relative self-stretch">
        {scale.p95Ms !== null && (
          <span
            style={{ left: `${durationMark(scale.p95Ms, scale).percent}%` }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-1"
          >
            p95
          </span>
        )}
      </span>
      <span className="text-right">Duration</span>
      <span className="text-right">Started</span>
    </div>
  )
}
