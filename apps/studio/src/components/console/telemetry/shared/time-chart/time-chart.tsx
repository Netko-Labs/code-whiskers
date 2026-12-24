import { cn } from '@code-whiskers/ui/lib/utils'
import { TimeAxis } from './time-axis'
import { TimeReadout } from './time-readout'
import type { TimeChartProps } from './types'

/** Lanes on one clock: a shared cursor, one axis, one readout. The overview's timeline, for telemetry. */
export function TimeChart({
  columns,
  cursor,
  label,
  describe,
  readout,
  isSelectable = true,
  children,
  className,
}: TimeChartProps) {
  const span =
    cursor.span ?? (cursor.active === null ? null : { start: cursor.active, end: cursor.active })

  return (
    <div
      role="group"
      aria-label={label}
      onPointerLeave={cursor.onPointerLeave}
      className={cn(
        'group/chart relative mx-gutter flex flex-col pt-3 [--lane-label:0px] md:[--lane-label:152px]',
        className,
      )}
    >
      {children}
      {columns.count > 0 ? (
        <TimeAxis
          columns={columns}
          cursor={cursor}
          describe={describe}
          isSelectable={isSelectable}
        />
      ) : (
        <span aria-hidden className="h-6" />
      )}
      {span && (
        <TimeReadout columns={columns} span={span} isSelectable={isSelectable}>
          {readout(span)}
        </TimeReadout>
      )}
    </div>
  )
}
