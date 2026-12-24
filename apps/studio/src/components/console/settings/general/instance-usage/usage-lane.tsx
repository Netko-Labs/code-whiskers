import { cn } from '@code-whiskers/ui/lib/utils'
import type { PointerEvent } from 'react'
import { formatInteger } from '@/components/shared/stats'
import { columnUnder } from '../../../shared/chart-cursor'
import { NOT_COUNTED_STRIPES, type UsageLaneProps } from './lib'

/** One kind of row: its total on the left, its days on the shared columns, on a scale of its own. */
export function UsageLane({ lane, days, active, move }: UsageLaneProps) {
  const track = (event: PointerEvent<HTMLDivElement>) => move(columnUnder(event, days.length))

  return (
    <div className="flex flex-col border-rule-soft border-b @lg:flex-row">
      <div className="flex shrink-0 items-baseline justify-between gap-x-2 pt-2.5 @lg:w-(--lane-label) @lg:flex-col @lg:justify-end @lg:gap-0.5 @lg:pt-0 @lg:pr-4 @lg:pb-2">
        <span className="flex items-baseline gap-1.5 text-ui">
          <span className="font-medium font-mono tabular-nums">
            {lane.total === null ? '—' : formatInteger(lane.total)}
          </span>
          <span className="text-muted-foreground">{lane.label}</span>
        </span>
        {lane.fact && <span className="text-2xs text-muted-foreground">{lane.fact}</span>}
      </div>
      <div
        onPointerMove={track}
        onPointerDown={track}
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
        className="relative grid h-16 min-w-0 touch-pan-y pt-4 @lg:flex-1"
      >
        {lane.peak > 0 && (
          <span
            aria-hidden
            className="absolute top-0.5 right-0 font-mono text-[10px] text-faint tabular-nums"
          >
            peak {formatInteger(lane.peak)}
          </span>
        )}
        {days.map((day, index) => {
          const count = day[lane.kind]
          return (
            <span
              key={day.day}
              style={count === null ? NOT_COUNTED_STRIPES : undefined}
              className={cn(
                'flex items-end justify-center transition-colors duration-fast',
                active === index && 'bg-surface-selected',
              )}
            >
              {count !== null && count > 0 && (
                <span
                  style={{ height: `max(3px, ${(count / lane.peak) * 100}%)` }}
                  className="mx-px w-full max-w-5 rounded-t-[3px] bg-chart-1"
                />
              )}
            </span>
          )
        })}
      </div>
    </div>
  )
}
