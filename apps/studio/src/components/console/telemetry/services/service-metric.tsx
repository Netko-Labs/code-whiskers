import { cn } from '@code-whiskers/ui/lib/utils'
import { TimePlot } from '../shared/time-chart'
import type { MetricAbsentProps, ServiceMetricProps } from './lib'

const FIGURES =
  'flex min-h-5 min-w-0 flex-wrap items-baseline gap-x-2.5 leading-5 @max-4xl/list:w-1/2 @max-4xl/list:leading-6'

/** Numbers on the marks they were counted from; side by side where the row is folded. */
export function ServiceMetric({ figures, columns, cursor, children }: ServiceMetricProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 @max-4xl/list:flex-row-reverse @max-4xl/list:items-center @max-4xl/list:gap-4">
      <div className={FIGURES}>{figures}</div>
      <TimePlot
        columns={columns}
        cursor={cursor}
        className="h-7 cursor-crosshair border-rule-soft border-b @max-4xl/list:h-5 @max-4xl/list:flex-1"
      >
        {children}
      </TimePlot>
    </div>
  )
}

/** Says there is nothing to count, in the place the count would stand. */
export function MetricAbsent({ children }: MetricAbsentProps) {
  return (
    <p
      className={cn(FIGURES, 'm-0 text-2xs text-muted-foreground leading-5 @max-4xl/list:ml-auto')}
    >
      {children}
    </p>
  )
}
