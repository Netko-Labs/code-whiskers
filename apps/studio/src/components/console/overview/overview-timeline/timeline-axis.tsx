import type { KeyboardEvent } from 'react'
import { columnAfter } from '../../shared/chart-cursor'
import { describeBucket, type TimelineAxisProps } from '../lib'

/** Labels the columns and is the keyboard's way in: arrows walk the same columns a pointer does. */
export function TimelineAxis({ timeline, ticks, cursor }: TimelineAxisProps) {
  const { buckets, stepMs } = timeline
  const value = cursor.active ?? buckets.length - 1
  const current = buckets[value]
  if (!current) return null

  const onKeyDown = (event: KeyboardEvent) => {
    const next = columnAfter(cursor.active, event.key, buckets.length)
    if (next === undefined) return
    event.preventDefault()
    cursor.move(next)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Moment on the timeline"
      aria-valuemin={0}
      aria-valuemax={buckets.length - 1}
      aria-valuenow={value}
      aria-valuetext={describeBucket(current, stepMs)}
      onKeyDown={onKeyDown}
      onBlur={() => cursor.move(null)}
      className="focus-ring relative ml-(--lane-label) h-6 rounded-sm"
    >
      {ticks.map((tick) => (
        <span
          key={tick.index}
          style={{ left: `${(tick.index / buckets.length) * 100}%` }}
          className="absolute top-1.5 whitespace-nowrap pl-1 font-mono text-[10px] text-muted-foreground leading-4 tabular-nums"
        >
          {tick.label}
        </span>
      ))}
    </div>
  )
}
