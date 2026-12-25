import { useIsMobile } from '@code-whiskers/ui/hooks/use-mobile'
import { Fragment } from 'react'
import { DataGroupHeader, DataList } from '@/components/shared/data-list'
import { groupByDay } from '@/shared/day-bands'
import { TRIAGE_TITLES } from '../../shared/console-data'
import { type TriageGroupsProps, useTriageRows } from '../lib'
import { TriageRow } from './triage-row'

/** One list, so the arrows walk across bands; the bands are headers inside it. */
export function TriageGroups({ model, selectedId }: TriageGroupsProps) {
  const { bucket, isDone } = model
  const { rows, lineOf, assigneeOf } = useTriageRows(model)
  const isMobile = useIsMobile()
  if (rows.length === 0) return null

  const bands = groupByDay(rows, ({ item, status }) => (isDone ? status.decidedAt : item.at))
  return (
    <DataList label={TRIAGE_TITLES[bucket]} hasOwnKeys>
      {bands.map((band) => (
        <Fragment key={band.label}>
          <DataGroupHeader label={band.label} className="sticky top-0 z-[1]" />
          {band.rows.map((entry) => (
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
