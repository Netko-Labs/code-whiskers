import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { LogLines } from '../../../shared/console-ui'
import { logPatternSearch } from '../../../telemetry'
import type { TriageDetailProps } from '../../lib'

const AXIS = ['-60m', '-45m', '-30m', '-15m', 'now']

export function LogDetail({ item }: TriageDetailProps) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-3 rounded-xl border border-border px-[18px] py-4">
        <div className="flex items-end justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-ui">{item.metricLabel}</span>
            <span className="text-2xs text-muted-foreground">{item.metricSub}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-bold font-mono text-[22px]">{item.metric}</span>
            <span className="text-2xs text-severity-warning-ink">{item.metricDelta}</span>
          </div>
        </div>
        <div className="flex h-24 items-end gap-1 border-border border-b pb-0.5">
          {(item.bars ?? []).map((bar, index) => (
            <div
              key={`${index}-${bar.percent}`}
              className={cn('flex-1 rounded-[1px]', bar.hot ? 'bg-severity-warning' : 'bg-border')}
              style={{ height: `${bar.percent}%` }}
            />
          ))}
        </div>
        <div className="flex justify-between font-mono text-2xs text-faint">
          {(item.axis ?? AXIS).map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-border border-b bg-surface-subtle px-3.5 py-2.5">
          <span className="flex items-baseline gap-2">
            <span className="font-semibold text-ui">Matched lines</span>
            <span className="font-mono text-2xs text-muted-foreground">{item.matchCount}</span>
          </span>
          {item.log && (
            <Link
              to="/console/live-logs"
              search={logPatternSearch(item.log)}
              className="focus-ring rounded-sm text-2xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Open in Live logs →
            </Link>
          )}
        </div>
        <LogLines lines={item.lines ?? []} />
      </div>
    </div>
  )
}
