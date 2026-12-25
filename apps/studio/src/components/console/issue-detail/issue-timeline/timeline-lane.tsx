import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { ColumnGuides, columnTrack } from '../../shared/chart-cursor'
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
      <ColumnGuides
        count={length}
        ticks={ticks}
        active={active}
        className={isTall ? 'top-4' : undefined}
      />
      <div
        {...columnTrack(length, onActive)}
        className={cn('absolute inset-0 grid touch-pan-y', isTall && 'pt-4')}
      >
        {children}
      </div>
    </LaneFrame>
  )
}
