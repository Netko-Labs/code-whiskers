import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowMeta, DataRowText } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { endLinesOnDots } from '@/shared/facts'
import { formatAge } from '@/shared/format-date'
import { PersonAvatar } from '../../shared/console-ui'
import { itemRing } from '../../shared/ring-state'
import { ITEM_ID_ATTRIBUTE, type TriageRowProps } from '../lib'

/** What it is, then why it is here. A triaged row folds away in place. */
export function TriageRow({
  bucket,
  entry,
  line,
  assignee,
  isSelected,
  isCovering,
}: TriageRowProps) {
  const { item, status, isLeaving } = entry
  const since = (status.done && status.decidedAt) || item.at

  return (
    <div
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-base ease-out-quart',
        isLeaving ? 'pointer-events-none grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]',
      )}
    >
      <div className="min-h-0 min-w-0 overflow-hidden">
        <DataRow
          isSelected={isSelected && !isLeaving}
          density="auto"
          render={
            <Link
              to="/console/triage/$bucket"
              params={{ bucket }}
              search={(previous) => ({ ...previous, sel: item.id })}
              replace={!isCovering}
              state={{ isOverList: isCovering }}
              {...{ [ITEM_ID_ATTRIBUTE]: item.id }}
            />
          }
        >
          <DataRowLead>
            <StateRing {...itemRing(item, status)} />
          </DataRowLead>
          <DataRowText title={item.title} description={endLinesOnDots(line)} isWhole />
          {assignee && (
            <span title={assignee.name} className="flex h-5 shrink-0 items-center">
              <PersonAvatar name={assignee.name} image={assignee.image} size="xs" />
              <span className="sr-only">assigned to {assignee.name}</span>
            </span>
          )}
          <DataRowMeta>{formatAge(since)}</DataRowMeta>
        </DataRow>
      </div>
    </div>
  )
}
