import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { formatInteger } from '@/components/shared/stats'
import { formatAge } from '@/shared/format-date'
import { formatDuration, formatMoment, formatStamp } from '../shared/telemetry-time'
import { DurationBar } from './duration-bar'
import { TRACE_GRID, type TraceRowProps } from './lib'

const EVIDENCE = 'text-right font-mono text-xs tabular-nums @max-2xl/list:text-2xs'

/** What was asked for and which service answered; whether it failed, how long it took, when. */
export function TraceRow({ trace, scale }: TraceRowProps) {
  const isFailed = trace.errors > 0

  return (
    <div role="listitem" className="min-w-0">
      <Link
        to="/console/traces/$traceId"
        params={{ traceId: trace.traceId }}
        data-slot="data-row"
        className={cn(
          'focus-ring-inset h-row border-rule-soft border-b text-ui transition-colors duration-fast hover:bg-surface-hover',
          TRACE_GRID,
          '@max-2xl/list:flex @max-2xl/list:h-auto @max-2xl/list:flex-wrap @max-2xl/list:gap-x-2.5 @max-2xl/list:gap-y-0.5 @max-2xl/list:py-2',
        )}
      >
        <span className="flex min-w-0 items-baseline gap-3 @max-2xl/list:contents">
          <span className="min-w-0 truncate font-medium text-foreground @max-2xl/list:order-1 @max-2xl/list:w-[calc(100%-5rem)]">
            {trace.rootName}
          </span>
          <span className="min-w-0 shrink-[3] truncate text-muted-foreground @max-2xl/list:order-3 @max-2xl/list:text-2xs">
            {trace.rootService}
          </span>
        </span>
        <span
          className={cn(
            EVIDENCE,
            'text-severity-error-ink @max-2xl/list:order-4',
            !isFailed && '@max-2xl/list:hidden',
          )}
        >
          {isFailed && `${formatInteger(trace.errors)} failed`}
        </span>
        <DurationBar
          durationMs={trace.durationMs}
          isFailed={isFailed}
          scale={scale}
          className="@max-2xl/list:order-6 @max-2xl/list:ml-auto @max-2xl/list:w-24"
        />
        <span
          className={cn(
            EVIDENCE,
            'text-foreground @max-2xl/list:order-2 @max-2xl/list:ml-auto @max-2xl/list:text-xs',
          )}
        >
          {formatDuration(trace.durationMs)}
        </span>
        <time
          dateTime={trace.startedAt.toISOString()}
          title={`${formatStamp(trace.startedAt)} · ${formatAge(trace.startedAt)} ago`}
          className={cn(EVIDENCE, 'whitespace-nowrap text-muted-foreground @max-2xl/list:order-5')}
        >
          {formatMoment(trace.startedAt)}
        </time>
      </Link>
    </div>
  )
}
