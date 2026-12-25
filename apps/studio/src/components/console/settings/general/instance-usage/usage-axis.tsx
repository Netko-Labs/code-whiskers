import { AXIS_TICK, ColumnAxis } from '../../../shared/chart-cursor'
import { describeDay, ticksOf, type UsageAxisProps } from './lib'

export function UsageAxis({ days, active, move }: UsageAxisProps) {
  const describe = (column: number) => {
    const day = days[column]
    return day && describeDay(day, column === days.length - 1)
  }

  return (
    <ColumnAxis label="Day" count={days.length} active={active} move={move} describe={describe}>
      {ticksOf(days).map((tick) => (
        <span
          key={tick.index}
          style={{ left: `${((tick.index + 0.5) / days.length) * 100}%` }}
          className={`${AXIS_TICK} -translate-x-1/2 last:right-0 last:left-auto! last:translate-x-0`}
        >
          {tick.label}
        </span>
      ))}
    </ColumnAxis>
  )
}
