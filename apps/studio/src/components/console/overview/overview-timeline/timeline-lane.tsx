import type { PointerEvent } from 'react'
import { columnUnder } from '../../shared/chart-cursor'
import { freshEventsOf, type TimelineLaneProps } from '../lib'
import { LaneFrame } from './lane-frame'
import { TimelineGuides } from './timeline-guides'
import { TimelineKey } from './timeline-key'
import { TimelineLaneLabel } from './timeline-lane-label'
import { TimelineMark } from './timeline-mark'

/** One signal: its name and total on the left, its marks on the shared columns. */
export function TimelineLane({ lane, timeline, ticks, cursor }: TimelineLaneProps) {
  const { buckets } = timeline
  const isErrors = lane.key === 'errors'
  const peak = Math.max(0, ...buckets.map((bucket) => bucket.events))
  const track = (event: PointerEvent<HTMLDivElement>) =>
    cursor.move(columnUnder(event, buckets.length))

  return (
    <LaneFrame isTall={isErrors} label={<TimelineLaneLabel lane={lane} />}>
      <TimelineGuides
        length={buckets.length}
        ticks={ticks}
        active={cursor.active}
        className={isErrors ? 'top-4' : undefined}
      />
      {isErrors && (
        <TimelineKey peak={peak} hasFresh={buckets.some((bucket) => freshEventsOf(bucket) > 0)} />
      )}
      <div
        onPointerMove={track}
        onPointerDown={track}
        style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
        className="absolute inset-0 grid touch-pan-y"
      >
        {buckets.map((bucket) => (
          <span key={bucket.at.getTime()} className="relative flex items-center justify-center">
            <TimelineMark lane={lane.key} bucket={bucket} peak={peak} />
          </span>
        ))}
      </div>
    </LaneFrame>
  )
}
