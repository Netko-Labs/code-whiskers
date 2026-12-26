import { cn } from '@code-whiskers/ui/lib/utils'
import { ROW_CONTROL } from '@/components/shared/data-list'
import { TimePlot } from '../shared/time-chart'
import type { MetricAbsentProps, MetricFigureProps, ServiceMetricProps } from './lib'

const FIGURES =
  'flex min-h-5 min-w-0 flex-wrap items-baseline gap-x-2.5 text-ui leading-5 @max-2xl/list:w-1/2 @max-2xl/list:leading-6'

/** Numbers on the marks they were counted from; side by side where the row is folded. */
export function ServiceMetric({ figures, columns, cursor, children }: ServiceMetricProps) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-1 pointer-coarse:gap-4 @max-2xl/list:flex-row-reverse @max-2xl/list:items-center @max-2xl/list:gap-4">
      <div className={FIGURES}>{figures}</div>
      <TimePlot
        columns={columns}
        cursor={cursor}
        className={cn(
          ROW_CONTROL,
          'tap-area h-7 cursor-crosshair border-rule-soft border-b @max-2xl/list:h-5 @max-2xl/list:flex-1',
        )}
      >
        {children}
      </TimePlot>
    </div>
  )
}

/** A count as every lane writes it: the number is evidence, what it counts is a word beside it. */
export function MetricFigure({ value, word, isFailed = false }: MetricFigureProps) {
  return (
    <>
      <span className="font-mono text-xs tabular-nums">{value}</span>
      {word && (
        <span className={cn('text-2xs', !isFailed && 'text-muted-foreground')}> {word}</span>
      )}
    </>
  )
}

/** Says there is nothing to count, in the place the count would stand. */
export function MetricAbsent({ children }: MetricAbsentProps) {
  return (
    <p
      className={cn(FIGURES, 'm-0 text-2xs text-muted-foreground leading-5 @max-2xl/list:ml-auto')}
    >
      {children}
    </p>
  )
}
