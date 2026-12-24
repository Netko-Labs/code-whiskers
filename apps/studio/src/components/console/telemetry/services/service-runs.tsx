import { formatAgo } from '@/shared/format-date'
import { runName, runsInRow, type ServiceRunsProps } from './lib'

/** The version each environment runs; the ones there is no room for are named on hover. */
export function ServiceRuns({ runs }: ServiceRunsProps) {
  const { shown, more } = runsInRow(runs)
  if (shown.length === 0) return null

  return (
    <span className="flex min-w-0 flex-wrap gap-x-3 text-2xs text-muted-foreground">
      {shown.map((run) => (
        <span
          key={runName(run)}
          title={`${runName(run)}, last heard ${formatAgo(run.lastSeen)}`}
          className="flex min-w-0 max-w-full gap-1"
        >
          {run.environment && <span className="truncate">{run.environment}</span>}
          {run.version && (
            <span className="truncate font-mono text-foreground tabular-nums">{run.version}</span>
          )}
        </span>
      ))}
      {more.length > 0 && <span title={more.map(runName).join('\n')}>and {more.length} more</span>}
    </span>
  )
}
