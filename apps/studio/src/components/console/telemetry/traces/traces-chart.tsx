import { cn } from '@code-whiskers/ui/lib/utils'
import { countOf, formatInteger, nounFor } from '@/components/shared/stats'
import { formatDuration } from '../shared/telemetry-time'
import { formatShare } from '../shared/telemetry-words'
import {
  LaneLabel,
  laneScale,
  PeakLabel,
  PlotFallback,
  ReadoutRow,
  TimeBars,
  TimeChart,
  TimeLane,
  TimeRanges,
  useTimeCursor,
  windowOf,
} from '../shared/time-chart'
import { describePoints, sumPoints, type TracesPartProps, traceColumns } from './lib'

const PLOT = 'absolute inset-x-0 top-4 bottom-0'

/** How many, how many failed and how slow, over the same columns: totals for all, not for a page. */
export function TracesChart({ state }: TracesPartProps) {
  const { data: stats, isError, isStale } = state.stats
  const columns = traceColumns(stats)
  const cursor = useTimeCursor(columns.count, (span) => state.update(windowOf(columns, span)))
  const points = stats?.points ?? []
  const busiest = Math.max(0, ...points.map((point) => point.count))
  const speed = laneScale(points.map((point) => point.p95Ms ?? 0))

  if (stats?.count === 0) return null
  if (!stats && isError && (state.list.isPending || state.list.isError)) return null

  return (
    <TimeChart
      columns={columns}
      cursor={cursor}
      label={
        stats
          ? `Traces over time. ${countOf(stats.count, 'trace')}, ${formatInteger(stats.errors)} failed, p50 ${formatDuration(stats.p50Ms ?? 0)}, p95 ${formatDuration(stats.p95Ms ?? 0)}`
          : 'Traces over time'
      }
      describe={(span) => describePoints(points, span)}
      readout={(span) => {
        const chosen = points.slice(span.start, span.end + 1)
        const { count, errors } = sumPoints(chosen)
        const only = chosen.length === 1 ? chosen[0] : undefined
        return (
          <>
            <ReadoutRow swatch="bg-chart-1" label="Traces" value={formatInteger(count)} />
            {errors > 0 && (
              <ReadoutRow swatch="bg-severity-error" label="Failed" value={formatInteger(errors)} />
            )}
            {only?.p50Ms != null && <ReadoutRow label="p50" value={formatDuration(only.p50Ms)} />}
            {only?.p95Ms != null && <ReadoutRow label="p95" value={formatDuration(only.p95Ms)} />}
          </>
        )
      }}
      className={isStale ? 'opacity-60' : undefined}
    >
      <TimeLane
        columns={columns}
        cursor={cursor}
        className="h-16 cursor-crosshair max-md:-mt-4 md:h-20"
        label={
          <LaneLabel
            value={stats && formatInteger(stats.count)}
            name={nounFor(stats?.count, 'trace')}
          >
            {stats && (
              <span
                className={cn(
                  'text-2xs',
                  stats.errors > 0 ? 'text-severity-error-ink' : 'text-muted-foreground',
                )}
              >
                {stats.errors > 0
                  ? `${formatInteger(stats.errors)} failed, ${formatShare(stats.errors, stats.count)}`
                  : 'None failed'}
              </span>
            )}
          </LaneLabel>
        }
      >
        {stats ? (
          <>
            <PeakLabel value={formatInteger(busiest)} />
            <span className={PLOT}>
              <TimeBars
                peak={busiest}
                bars={points.map((point) => [
                  { key: 'failed', value: point.errors, className: 'bg-severity-error' },
                  { key: 'fine', value: point.count - point.errors, className: 'bg-chart-1/50' },
                ])}
              />
            </span>
          </>
        ) : (
          <PlotFallback isError={isError} onRetry={state.retry} />
        )}
      </TimeLane>
      <TimeLane
        columns={columns}
        cursor={cursor}
        className="h-14 cursor-crosshair max-md:-mt-4 md:h-16"
        label={
          <LaneLabel value={stats && formatDuration(stats.p95Ms ?? 0)} name="p95">
            {stats && (
              <span className="text-2xs text-muted-foreground">
                {formatDuration(stats.p50Ms ?? 0)} p50
              </span>
            )}
          </LaneLabel>
        }
      >
        {stats ? (
          <>
            <PeakLabel value={formatDuration(speed.top)} isCut={speed.isCut} />
            <span className={PLOT}>
              <TimeRanges
                peak={speed.top}
                ranges={points.map(({ p50Ms, p95Ms }) =>
                  p50Ms === null || p95Ms === null ? null : { from: p50Ms, to: p95Ms },
                )}
              />
            </span>
          </>
        ) : (
          !isError && <PlotFallback isError={false} onRetry={state.retry} />
        )}
      </TimeLane>
    </TimeChart>
  )
}
