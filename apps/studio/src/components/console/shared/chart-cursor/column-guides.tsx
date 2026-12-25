import { cn } from '@code-whiskers/ui/lib/utils'
import type { ColumnGuidesProps } from './types'

/** A line at every tick and the column being read, drawn behind a lane's marks. */
export function ColumnGuides({ count, ticks, active, className }: ColumnGuidesProps) {
  const left = (index: number) => `${(index / count) * 100}%`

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
          style={{ left: left(active), width: `${100 / count}%` }}
          className="absolute inset-y-0 bg-surface-selected"
        />
      )}
    </span>
  )
}
