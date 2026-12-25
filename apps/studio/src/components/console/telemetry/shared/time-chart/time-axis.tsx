import { cn } from '@code-whiskers/ui/lib/utils'
import { useId } from 'react'
import type { TimeAxisProps } from './types'
import { timeTicks, windowLabel } from './utils'
import { AXIS_HINT } from './values'

/** Labels the columns and is the keyboard's way in: arrows walk the same columns a pointer does. */
export function TimeAxis({ columns, cursor, describe, isSelectable }: TimeAxisProps) {
  const hintId = useId()
  const current = cursor.active ?? columns.count - 1
  const span = cursor.span ?? { start: current, end: current }

  return (
    <>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Moment on the chart"
        aria-describedby={isSelectable ? hintId : undefined}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, columns.count - 1)}
        aria-valuenow={Math.max(0, current)}
        aria-valuetext={
          columns.count > 0 ? `${windowLabel(columns, span)}: ${describe(span)}` : undefined
        }
        onKeyDown={cursor.onKeyDown}
        onBlur={cursor.release}
        className="focus-ring-inset relative ml-(--lane-label) h-6 rounded-sm"
      >
        {timeTicks(columns).map((tick) => (
          <span
            key={tick.at}
            style={{ left: `${tick.position * 100}%` }}
            className={cn(
              'absolute top-1.5 whitespace-nowrap font-mono text-[10px] text-muted-foreground leading-4 tabular-nums',
              tick.isWideOnly && 'max-sm:hidden',
            )}
          >
            {tick.label}
          </span>
        ))}
      </div>
      {isSelectable && (
        <span id={hintId} className="sr-only">
          {AXIS_HINT}
        </span>
      )}
    </>
  )
}
