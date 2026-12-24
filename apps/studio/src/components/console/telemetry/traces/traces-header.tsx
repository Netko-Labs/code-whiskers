import { cn } from '@code-whiskers/ui/lib/utils'
import { COLUMN_LABELS } from '@/components/shared/data-list'
import { durationMark, TRACE_GRID, type TracesHeaderProps } from './lib'

/** Names the columns, and the rule that runs through the bars under it. */
export function TracesHeader({ scale }: TracesHeaderProps) {
  const p95Ms = scale?.p95Ms ?? null

  return (
    <div aria-hidden className={cn(COLUMN_LABELS, 'h-8 @max-2xl/list:hidden', TRACE_GRID)}>
      <span>Trace</span>
      <span />
      <span className="relative self-stretch">
        {scale && p95Ms !== null && (
          <span
            style={{ left: `${durationMark(p95Ms, scale).percent}%` }}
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
