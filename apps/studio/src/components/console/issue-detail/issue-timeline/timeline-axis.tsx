import { AXIS_TICK, ColumnAxis } from '../../shared/chart-cursor'
import { describeBucket, type TimelineAxisProps } from '../lib'

export function TimelineAxis({ buckets, period, columns }: TimelineAxisProps) {
  const { length, ticks, active, onActive } = columns
  const describe = (column: number) => {
    const bucket = buckets[column]
    return bucket && describeBucket(bucket, period)
  }

  return (
    <ColumnAxis
      label="Moment on the timeline"
      count={length}
      active={active}
      move={onActive}
      describe={describe}
    >
      {ticks.map(({ index, label }) => (
        <span
          key={index}
          style={{ left: `${(index / length) * 100}%` }}
          className={`${AXIS_TICK} pl-1`}
        >
          {label}
        </span>
      ))}
      <span className={`${AXIS_TICK} right-0`}>{period === '24h' ? 'now' : 'today'}</span>
    </ColumnAxis>
  )
}
