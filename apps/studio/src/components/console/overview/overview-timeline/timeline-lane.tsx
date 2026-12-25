import { ColumnGuides, columnTrack } from '../../shared/chart-cursor'
import { freshEventsOf, type TimelineLaneProps } from '../lib'
import { LaneFrame } from './lane-frame'
import { TimelineKey } from './timeline-key'
import { TimelineLaneLabel } from './timeline-lane-label'
import { TimelineMark } from './timeline-mark'

/** One signal: its name and total on the left, its marks on the shared columns. */
export function TimelineLane({ lane, timeline, ticks, cursor }: TimelineLaneProps) {
  const { buckets } = timeline
  const isErrors = lane.key === 'errors'
  const peak = Math.max(0, ...buckets.map((bucket) => bucket.events))

  return (
    <LaneFrame isTall={isErrors} label={<TimelineLaneLabel lane={lane} />}>
      <ColumnGuides
        count={buckets.length}
        ticks={ticks}
        active={cursor.active}
        className={isErrors ? 'top-4' : undefined}
      />
      {isErrors && (
        <TimelineKey peak={peak} hasFresh={buckets.some((bucket) => freshEventsOf(bucket) > 0)} />
      )}
      <div
        {...columnTrack(buckets.length, cursor.move)}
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
