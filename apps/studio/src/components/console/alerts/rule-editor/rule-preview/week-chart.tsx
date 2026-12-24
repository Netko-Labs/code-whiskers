import { type PointerEvent, useState } from 'react'
import { StateRing } from '@/components/shared/status'
import {
  columnAt,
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
  const [active, setActive] = useState<number | null>(null)
  const { buckets, unit } = history
  const volume = volumeOf(history)
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.volume))
  const fired = buckets.filter((bucket) => bucket.firings > 0)
  const shown = active === null ? undefined : buckets[active]
  const track = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    setActive(columnAt((event.clientX - box.left) / box.width, buckets.length))
  }

  return (
    <div className="flex flex-col">
      <div
        role="img"
        aria-label={[
          `${volume.toLocaleString('en-US')} ${UNIT_NOUN[unit][1]} over 7 days.`,
          ...fired.map((bucket) => describeColumn(bucket, history)),
        ].join(' ')}
        onPointerMove={track}
        onPointerDown={track}
        onPointerLeave={() => setActive(null)}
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
