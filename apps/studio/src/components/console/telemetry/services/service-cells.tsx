import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { useMemo } from 'react'
import { ROW_CONTROL } from '@/components/shared/data-list'
import { formatInteger, nounFor } from '@/components/shared/stats'
import { QUIET_LINK } from '@/components/shared/text-link'
import { formatDuration } from '../shared/telemetry-time'
import { formatRate, formatShare } from '../shared/telemetry-words'
import { TimeBars, TimeRanges } from '../shared/time-chart'
import type { ServiceCellProps } from './lib'
import { MetricAbsent, MetricFigure, ServiceMetric } from './service-metric'

const PLAIN = cn(QUIET_LINK, ROW_CONTROL, 'whitespace-nowrap text-foreground')
const FAILED = cn(PLAIN, 'text-severity-error-ink hover:text-severity-error-ink')

// Reading a moment redraws every number on the page; the marks of a cell stay as they are.

export function RequestsCell({ service, reading, peak, link, ...plot }: ServiceCellProps) {
  const { points } = service
  const marks = useMemo(
    () => (
      <TimeBars
        peak={peak}
        bars={points.map(({ requests, errors }) => [
          { key: 'failed', value: errors, className: 'bg-severity-error' },
          { key: 'fine', value: requests - errors, className: 'bg-chart-1/50' },
        ])}
      />
    ),
    [points, peak],
  )

  if (service.requests === 0) return <MetricAbsent>No requests</MetricAbsent>
  return (
    <ServiceMetric
      {...plot}
      figures={
        <>
          <Link to="/console/traces" search={link} className={PLAIN}>
            <MetricFigure value={formatRate(reading.requests, reading.lengthMs)} />
          </Link>
          {reading.errors > 0 && (
            <Link to="/console/traces" search={{ ...link, errors: true }} className={FAILED}>
              <MetricFigure
                value={formatShare(reading.errors, reading.requests)}
                word="failed"
                isFailed
              />
            </Link>
          )}
        </>
      }
    >
      {marks}
    </ServiceMetric>
  )
}

export function DurationCell({ service, reading, peak, link, ...plot }: ServiceCellProps) {
  const { points } = service
  const marks = useMemo(
    () => (
      <TimeRanges
        peak={peak}
        ranges={points.map(({ p50Ms, p95Ms }) =>
          p50Ms === null || p95Ms === null ? null : { from: p50Ms, to: p95Ms },
        )}
      />
    ),
    [points, peak],
  )

  if (service.requests === 0) return null
  return (
    <ServiceMetric
      {...plot}
      figures={
        reading.p95Ms !== null && (
          <Link to="/console/traces" search={{ ...link, sort: 'slowest' }} className={PLAIN}>
            <MetricFigure value={formatDuration(reading.p95Ms)} word="p95" />
          </Link>
        )
      }
    >
      {marks}
    </ServiceMetric>
  )
}

export function LinesCell({ service, reading, peak, link, ...plot }: ServiceCellProps) {
  const { points } = service
  const marks = useMemo(
    () => (
      <TimeBars
        peak={peak}
        bars={points.map(({ logs, logErrors }) => [
          { key: 'errors', value: logErrors, className: 'bg-severity-error' },
          { key: 'other', value: logs - logErrors, className: 'bg-chart-1/50' },
        ])}
      />
    ),
    [points, peak],
  )

  if (service.logs === 0) return <MetricAbsent>No log lines</MetricAbsent>
  return (
    <ServiceMetric
      {...plot}
      figures={
        <>
          <Link to="/console/live-logs" search={link} className={PLAIN}>
            <MetricFigure
              value={formatInteger(reading.logs)}
              word={nounFor(reading.logs, 'line')}
            />
          </Link>
          {reading.logErrors > 0 && (
            <Link
              to="/console/live-logs"
              search={{ ...link, levels: ['fatal', 'error'] }}
              className={FAILED}
            >
              <MetricFigure
                value={formatInteger(reading.logErrors)}
                word={nounFor(reading.logErrors, 'error')}
                isFailed
              />
            </Link>
          )}
        </>
      }
    >
      {marks}
    </ServiceMetric>
  )
}
