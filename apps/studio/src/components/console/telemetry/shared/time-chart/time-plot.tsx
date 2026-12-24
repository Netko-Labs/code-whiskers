import { cn } from '@code-whiskers/ui/lib/utils'
import type { TimePlotProps } from './types'

/** Marks on the shared columns, and the surface the cursor is moved over. */
export function TimePlot({ columns, cursor, children, className }: TimePlotProps) {
  const at = (column: number) => `${(column / columns.count) * 100}%`

  return (
    <div
      {...cursor.plot}
      data-plot
      className={cn('relative min-w-0 touch-pan-y select-none', className)}
    >
      {cursor.active !== null && !cursor.span && (
        <span
          aria-hidden
          style={{ left: at(cursor.active), width: at(1) }}
          className="absolute inset-y-0 bg-surface-selected"
        />
      )}
      {children}
      {cursor.span && (
        <span
          aria-hidden
          style={{
            left: at(cursor.span.start),
            width: at(cursor.span.end - cursor.span.start + 1),
          }}
          className="absolute inset-y-0 border-ring border-x bg-ring/15"
        />
      )}
    </div>
  )
}
