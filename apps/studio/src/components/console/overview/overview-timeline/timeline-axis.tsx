import { AXIS_TICK, ColumnAxis } from '../../shared/chart-cursor'
import { describeBucket, type TimelineAxisProps } from '../lib'

export function TimelineAxis({ timeline, ticks, cursor }: TimelineAxisProps) {
  const { buckets, stepMs } = timeline
  if (buckets.length === 0) return null
  const describe = (column: number) => {
    const bucket = buckets[column]
    return bucket && describeBucket(bucket, stepMs)
  }

  return (
    <ColumnAxis
      label="Moment on the timeline"
      count={buckets.length}
      active={cursor.active}
      move={cursor.move}
      describe={describe}
    >
      {ticks.map((tick) => (
        <span
          key={tick.index}
          style={{ left: `${(tick.index / buckets.length) * 100}%` }}
          className={`${AXIS_TICK} pl-1`}
        >
          {tick.label}
        </span>
      ))}
    </ColumnAxis>
  )
}
