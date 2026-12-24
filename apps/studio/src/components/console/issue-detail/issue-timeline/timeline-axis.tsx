import type { KeyboardEvent } from 'react'
import { columnAfter } from '../../shared/chart-cursor'
import { describeBucket, type TimelineAxisProps } from '../lib'

const TICK =
  'absolute top-1.5 whitespace-nowrap font-mono text-[10px] text-muted-foreground leading-4 tabular-nums'

/** Names the columns, and is the keyboard's way to read one out. */
export function TimelineAxis({ buckets, period, columns }: TimelineAxisProps) {
  const { length, ticks, active, onActive } = columns
  const value = active ?? length - 1
  const current = buckets[value]
  const onKeyDown = (event: KeyboardEvent) => {
    const next = columnAfter(active, event.key, length)
    if (next === undefined) return
    event.preventDefault()
    onActive(next)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Moment on the timeline"
      aria-valuemin={0}
      aria-valuemax={length - 1}
      aria-valuenow={value}
      aria-valuetext={current && describeBucket(current, period)}
      onKeyDown={onKeyDown}
      onBlur={() => onActive(null)}
      className="focus-ring relative ml-(--lane-label) h-6 rounded-sm"
    >
      {ticks.map(({ index, label }) => (
        <span key={index} style={{ left: `${(index / length) * 100}%` }} className={`${TICK} pl-1`}>
          {label}
        </span>
      ))}
      <span className={`${TICK} right-0`}>{period === '24h' ? 'now' : 'today'}</span>
    </div>
  )
}
