import { formatAge } from '@/shared/format-date'
import { RUNS_SHOWN, runName, type ServiceRunsProps } from './lib'

/**
 * The version each environment runs: those last heard from, by name so that they hold still while
 * they take turns to report; the rest are named on hover.
 */
export function ServiceRuns({ runs }: ServiceRunsProps) {
  const named = runs.filter((run) => run.environment || run.version)
  if (named.length === 0) return null
  const shown = named.slice(0, RUNS_SHOWN).sort((a, b) => runName(a).localeCompare(runName(b)))
  const more = named.slice(RUNS_SHOWN)

  return (
    <span className="flex min-w-0 flex-wrap gap-x-3 text-2xs text-muted-foreground">
      {shown.map((run) => (
        <span
          key={runName(run)}
          title={`${runName(run)}, last heard ${formatAge(run.lastSeen)} ago`}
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
