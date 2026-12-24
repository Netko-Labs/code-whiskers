import { cn } from '@code-whiskers/ui/lib/utils'
import type { TimelineGuidesProps } from '../lib'

/** Where a day starts, and the column being read, drawn behind a lane's marks. */
export function TimelineGuides({ length, ticks, active, className }: TimelineGuidesProps) {
  const left = (index: number) => `${(index / length) * 100}%`

  return (
    <span aria-hidden className={cn('absolute inset-0', className)}>
      {ticks.map((tick) => (
        <span
          key={tick.index}
          style={{ left: left(tick.index) }}
          className="absolute inset-y-0 w-px bg-rule-soft"
        />
      ))}
      {active !== null && (
        <span
          style={{ left: left(active), width: `${100 / length}%` }}
          className="absolute inset-y-0 bg-surface-selected"
        />
      )}
    </span>
  )
}
