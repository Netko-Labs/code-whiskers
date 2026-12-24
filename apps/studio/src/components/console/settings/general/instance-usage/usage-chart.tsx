import { useState } from 'react'
import { hasUncountedDays, type UsageChartProps } from './lib'
import { UsageAxis } from './usage-axis'
import { UsageLane } from './usage-lane'
import { UsageTooltip } from './usage-tooltip'

/** Four small charts that share their days, so a busy day reads straight down. */
export function UsageChart({ days, lanes }: UsageChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const activeDay = active === null ? undefined : days[active]

  return (
    <div className="@container">
      <div
        className="relative flex flex-col [--lane-label:0px] @lg:[--lane-label:168px]"
        onPointerLeave={() => setActive(null)}
      >
        {lanes.map((lane) => (
          <UsageLane key={lane.kind} lane={lane} days={days} active={active} onActive={setActive} />
        ))}
        <UsageAxis days={days} active={active} onActive={setActive} />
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
