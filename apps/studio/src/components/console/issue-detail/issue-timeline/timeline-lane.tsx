import { cn } from '@code-whiskers/ui/lib/utils'
import type { PointerEvent } from 'react'
import { formatInteger } from '@/components/shared/stats'
import { columnUnder } from '../../shared/chart-cursor'
import type { TimelineLaneProps } from '../lib'
import { LaneFrame } from './lane-frame'

/** One signal: its total and what qualifies it, then its marks on the shared columns. */
export function TimelineLane({
  value,
  label,
  notes = [],
  isTall = false,
  columns,
  children,
}: TimelineLaneProps) {
  const { length, ticks, active, onActive } = columns
  const left = (index: number) => `${(index / length) * 100}%`
  const track = (event: PointerEvent<HTMLDivElement>) => onActive(columnUnder(event, length))

  return (
    <LaneFrame
      isTall={isTall}
      label={
        <>
          <span className="flex items-baseline gap-2">
            <span
              className={cn(
                'font-medium font-mono text-foreground tabular-nums',
                isTall ? 'text-title @max-2xl:text-ui' : 'text-ui',
              )}
            >
              {formatInteger(value)}
            </span>
            <span className="text-muted-foreground text-ui">{label}</span>
          </span>
          {notes.length > 0 && (
            <span className="flex flex-wrap gap-x-2 text-2xs text-muted-foreground tabular-nums">
              {notes.map((note) => (
                <span key={note}>{note}</span>
              ))}
            </span>
          )}
        </>
      }
    >
      <span aria-hidden className={cn('absolute inset-0', isTall && 'top-4')}>
        {ticks.map(({ index }) => (
          <span
            key={index}
            style={{ left: left(index) }}
            className="absolute inset-y-0 w-px bg-rule-soft"
          />
        ))}
        {active !== null && (
          <span
            style={{ left: left(active), width: left(1) }}
            className="absolute inset-y-0 bg-surface-selected"
          />
        )}
      </span>
      <div
        onPointerMove={track}
        onPointerDown={track}
        style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
        className={cn('absolute inset-0 grid touch-pan-y', isTall && 'pt-4')}
      >
        {children}
      </div>
    </LaneFrame>
  )
}
