import { useChartCursor } from '../../../shared/chart-cursor'
import { hasUncountedDays, type UsageChartProps } from './lib'
import { UsageAxis } from './usage-axis'
import { UsageLane } from './usage-lane'
import { UsageTooltip } from './usage-tooltip'

/** Four small charts that share their days, so a busy day reads straight down. */
export function UsageChart({ days, lanes }: UsageChartProps) {
  const { active, move, frame } = useChartCursor()
  const activeDay = active === null ? undefined : days[active]

  return (
    <div className="@container">
      <div
        {...frame}
        className="relative flex flex-col [--lane-label:0px] @lg:[--lane-label:168px]"
      >
        {lanes.map((lane) => (
          <UsageLane key={lane.kind} lane={lane} days={days} active={active} move={move} />
        ))}
        <UsageAxis days={days} active={active} move={move} />
        {activeDay && active !== null && (
          <UsageTooltip
            day={activeDay}
            isToday={active === days.length - 1}
            position={(active + 0.5) / days.length}
          />
        )}
      </div>
      {hasUncountedDays(days) && (
        <p className="m-0 pt-1 text-2xs text-muted-foreground">
          Striped days were not counted, so they are unknown, not empty.
        </p>
      )}
    </div>
  )
}
