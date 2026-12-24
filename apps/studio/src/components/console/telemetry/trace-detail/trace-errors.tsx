import { Link } from '@tanstack/react-router'
import {
  DataList,
  DataRow,
  DataRowLead,
  DataRowMeta,
  DataRowText,
} from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import { SeverityDot } from '@/components/shared/status'
import { levelTone } from '../../shared/ring-state'
import { formatClock } from '../shared/telemetry-time'
import type { TraceErrorsProps } from './lib'

/** Issues an SDK reported with this trace's id, in the order the trace ran into them. */
export function TraceErrors({ context, isError, onRetry }: TraceErrorsProps) {
  const errors = context?.errors ?? []
  const issues = context?.issues ?? errors.length
  if (errors.length === 0 && !isError) return null

  return (
    <Section title="Errors">
      {isError ? (
        <LoadNote onRetry={onRetry}>
          Whether an error was reported from this trace did not load.
        </LoadNote>
      ) : (
        <DataList label="Errors" isInset>
          {errors.map((error) => (
            <DataRow
              key={error.eventId}
              render={
                <Link
                  to="/console/issues/$issueId"
                  params={{ issueId: error.issueId }}
                  search={{ event: error.eventId }}
                />
              }
            >
              <DataRowLead>
                <SeverityDot tone={levelTone(error.level)} label={error.level} />
              </DataRowLead>
              <DataRowText title={error.title} />
              <DataRowMeta>
                {!!error.count && error.count > 1 && (
                  <span className="pr-3">×{formatInteger(error.count)}</span>
                )}
                {formatClock(error.receivedAt)}
              </DataRowMeta>
            </DataRow>
          ))}
        </DataList>
      )}
      {issues > errors.length && (
        <p className="m-0 text-2xs text-muted-foreground tabular-nums">
          The first {errors.length} of {formatInteger(issues)} issues
        </p>
      )}
    </Section>
  )
}
