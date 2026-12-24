import { useId } from 'react'
import type { TimeMomentProps } from './types'
import { windowLabel } from './utils'
import { AXIS_HINT } from './values'

/**
 * The time a table of small charts is about: the whole window, or the columns being read. It is the
 * keyboard's way into charts that have no axis of their own.
 */
export function TimeMoment({ columns, cursor, whole, describe }: TimeMomentProps) {
  const hintId = useId()
  const current = cursor.active ?? columns.count - 1
  const read = cursor.span ?? (cursor.active === null ? null : { start: current, end: current })

  return (
    <>
      <span
        role="slider"
        tabIndex={0}
        aria-label="Moment on the charts"
        aria-describedby={hintId}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, columns.count - 1)}
        aria-valuenow={Math.max(0, current)}
        aria-valuetext={
          read ? `${windowLabel(columns, read)}: ${describe(read)}` : `${whole}: ${describe(null)}`
        }
        onKeyDown={cursor.onKeyDown}
        onBlur={cursor.release}
        className="focus-ring rounded-sm"
      >
        {read ? (
          <span className="font-mono text-foreground tabular-nums">
            {windowLabel(columns, read)}
          </span>
        ) : (
          whole
        )}
      </span>
      <span id={hintId} className="sr-only">
        {AXIS_HINT}
      </span>
    </>
  )
}
