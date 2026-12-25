import type { KeyboardEvent } from 'react'
import type { ColumnAxisProps } from './types'
import { columnAfter } from './utils'

/** Holds the names of the columns, and is the keyboard's way in: arrows walk what a pointer walks. */
export function ColumnAxis({ label, count, active, move, describe, children }: ColumnAxisProps) {
  const column = active ?? count - 1
  const onKeyDown = (event: KeyboardEvent) => {
    const next = columnAfter(active, event.key, count)
    if (next === undefined) return
    event.preventDefault()
    move(next)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={column}
      aria-valuetext={describe(column)}
      onKeyDown={onKeyDown}
      onBlur={() => move(null)}
      className="focus-ring relative ml-(--lane-label) h-6 rounded-sm"
    >
      {children}
    </div>
  )
}
