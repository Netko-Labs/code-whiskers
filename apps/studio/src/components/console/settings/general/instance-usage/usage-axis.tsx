import type { KeyboardEvent } from 'react'
import { columnAfter } from '../../../shared/chart-cursor'
import { describeDay, ticksOf, type UsageAxisProps } from './lib'

/** Names the days and is the keyboard's way in: arrows walk the columns a pointer walks. */
export function UsageAxis({ days, active, move }: UsageAxisProps) {
  const last = days.length - 1
  const current = days[active ?? last]
  const onKeyDown = (event: KeyboardEvent) => {
    const next = columnAfter(active, event.key, days.length)
    if (next === undefined) return
    event.preventDefault()
    move(next)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Day"
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={active ?? last}
      aria-valuetext={current && describeDay(current, (active ?? last) === last)}
      onKeyDown={onKeyDown}
      onBlur={() => move(null)}
      className="focus-ring relative ml-(--lane-label) h-6 rounded-sm"
    >
      {ticksOf(days).map((tick) => (
        <span
          key={tick.index}
          style={{ left: `${((tick.index + 0.5) / days.length) * 100}%` }}
          className="absolute top-1.5 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-muted-foreground leading-4 tabular-nums last:right-0 last:left-auto! last:translate-x-0"
        >
          {tick.label}
        </span>
      ))}
    </div>
  )
}
