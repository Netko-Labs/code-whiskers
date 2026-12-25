import { useIsMobile } from '@code-whiskers/ui/hooks/use-mobile'
import { Fragment } from 'react'
import { DataGroupHeader, DataList } from '@/components/shared/data-list'
import { TRIAGE_TITLES } from '../../shared/console-data'
import { groupByRecency, type TriageGroupsProps, useTriageRows } from '../lib'
import { TriageRow } from './triage-row'

/** One list, so the arrows walk across bands; the bands are headers inside it. */
export function TriageGroups({ model, selectedId }: TriageGroupsProps) {
  const { bucket, isDone } = model
  const { rows, lineOf, assigneeOf } = useTriageRows(model)
  const isMobile = useIsMobile()
  if (rows.length === 0) return null

  const groups = groupByRecency(rows, ({ item, status }) => (isDone ? status.decidedAt : item.at))
  return (
    <DataList label={TRIAGE_TITLES[bucket]} hasOwnKeys>
      {groups.map((group) => (
        <Fragment key={group.key}>
          <DataGroupHeader label={group.label} className="sticky top-0 z-[1]" />
          {group.rows.map((entry) => (
            <TriageRow
              key={entry.item.id}
              bucket={bucket}
              entry={entry}
              line={lineOf(entry)}
              assignee={assigneeOf(entry)}
              isSelected={entry.item.id === selectedId}
              isCovering={isMobile}
            />
          ))}
        </Fragment>
      ))}
    </DataList>
  )
}
