import { countOn, fullDay, USAGE_LANES, type UsageTooltipProps } from './lib'

/** Every lane's count on one day; it sits beside the pointer and never past the edge. */
export function UsageTooltip({ day, isToday, position }: UsageTooltipProps) {
  return (
    <div
      aria-hidden
      style={{
        left: `calc(var(--lane-label) + (100% - var(--lane-label)) * ${position})`,
        transform: `translateX(${position > 0.5 ? 'calc(-100% - 14px)' : '14px'})`,
      }}
      className="pointer-events-none absolute top-6 z-20 flex w-max flex-col gap-1 rounded-lg bg-popover px-3 py-2.5 text-2xs text-popover-foreground shadow-overlay"
    >
      <span className="font-mono text-muted-foreground">
        {fullDay(day.day)}
        {isToday && ', so far'}
      </span>
      {USAGE_LANES.map((lane) => (
        <span
          key={lane.kind}
          className={day[lane.kind] === null ? 'text-muted-foreground' : 'tabular-nums'}
        >
          {countOn(lane, day)}
        </span>
      ))}
    </div>
  )
}
