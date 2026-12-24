import type { PointerEvent } from 'react'
import { countOf } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { columnUnder, useChartCursor } from '../../../shared/chart-cursor'
import {
  dayTicks,
  describeColumn,
  peakText,
  UNIT_LABEL,
  UNIT_NOUN,
  volumeOf,
  type WeekChartProps,
} from './lib'
import { WeekColumn } from './week-column'

/** The overview's clock, for one rule: real volume in grey, and where it would have fired. */
export function WeekChart({ history }: WeekChartProps) {
  const { active, move, frame } = useChartCursor()
  const { buckets, unit } = history
  const volume = volumeOf(history)
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.volume))
  const fired = buckets.filter((bucket) => bucket.firings > 0)
  const shown = active === null ? undefined : buckets[active]
  const track = (event: PointerEvent<HTMLDivElement>) => move(columnUnder(event, buckets.length))

  return (
    <div className="flex flex-col">
      <div
        {...frame}
        role="img"
        aria-label={[
          `${countOf(volume, UNIT_NOUN[unit])} over 7 days.`,
          ...fired.map((bucket) => describeColumn(bucket, history)),
        ].join(' ')}
        onPointerMove={track}
        onPointerDown={track}
        style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
        className="grid h-28 touch-pan-y border-rule-soft border-b"
      >
        {buckets.map((bucket, index) => (
          <WeekColumn
            key={bucket.at.getTime()}
            bucket={bucket}
            peak={peak}
            isActive={active === index}
          />
        ))}
      </div>
      <div aria-hidden className="relative h-6">
        {dayTicks(history).map((tick) => (
          <span
            key={tick.offset}
            style={{ left: `${tick.offset * 100}%` }}
            className="absolute top-1.5 border-border border-l pl-1 font-mono text-[10px] text-muted-foreground leading-3"
          >
            {tick.label}
          </span>
        ))}
      </div>
      <div className="flex h-5 items-center gap-3 text-2xs text-muted-foreground">
        {shown ? (
          <span className="truncate font-mono">{describeColumn(shown, history)}</span>
        ) : (
          <>
            {fired.length > 0 && (
              <span className="flex items-center gap-1.5">
                <StateRing state="broken" tone="error" size="sm" />
                Would have fired
              </span>
            )}
            {volume > 0 && (
              <>
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="size-2 rounded-[2px] bg-foreground/25" />
                  {UNIT_LABEL[unit]}
                </span>
                <span className="ml-auto font-mono text-[10px] tabular-nums">
                  {peakText(history)}
                </span>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
