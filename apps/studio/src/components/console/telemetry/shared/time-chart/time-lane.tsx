import { cn } from '@code-whiskers/ui/lib/utils'
import { TimePlot } from './time-plot'
import type { TimeLaneProps } from './types'

/** One signal: its name and totals on the left, its marks on the shared columns. */
export function TimeLane({ columns, cursor, label, children, className }: TimeLaneProps) {
  return (
    <div className="flex flex-col border-rule-soft border-b max-md:not-first:mt-2 md:flex-row">
      <div className="flex min-w-0 shrink-0 flex-col justify-center md:w-(--lane-label) md:pr-4">
        {label}
      </div>
      <TimePlot columns={columns} cursor={cursor} className={cn('md:flex-1', className)}>
        {children}
      </TimePlot>
    </div>
  )
}
