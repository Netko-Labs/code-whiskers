import { useState } from 'react'
import { DataListSkeleton } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { missingNote } from '../../shared/console-data'
import {
  groupByRecency,
  matchesQuery,
  type TriageListProps,
  useLeavingRows,
  useTriageKeys,
} from '../lib'
import { TriageGroups } from './triage-groups'
import { TriageListEmpty } from './triage-list-empty'
import { TriageListHeader } from './triage-list-header'

export function TriageList(props: TriageListProps) {
  const { bucket, filter, items, selectedId, gaps, isCut, onRetry } = props
  const [query, setQuery] = useState('')
  const shown = query ? items.filter((item) => matchesQuery(item, query)) : items
  const rows = useLeavingRows(shown, `${bucket}|${filter}|${query}`)
  useTriageKeys(shown, selectedId, bucket)
  const isMissing = gaps.missing.length > 0
  const isWaiting = gaps.waiting.length > 0

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TriageListHeader
        bucket={bucket}
        filter={filter}
        count={isMissing || isWaiting ? null : shown.length}
        isCut={isCut}
        query={query}
        onQuery={setQuery}
      />
      {rows.length > 0 && isMissing && (
        <LoadNote onRetry={onRetry} className="border-border border-b px-gutter py-2.5">
          {missingNote(gaps.missing)}
        </LoadNote>
      )}
      {rows.length > 0 ? (
        <TriageGroups
          bucket={bucket}
          groups={groupByRecency(rows)}
          selectedId={selectedId}
          isCut={isCut}
        />
      ) : isWaiting ? (
        <DataListSkeleton rows={8} density="auto" className="[&>div]:h-[54px]" />
      ) : (
        <TriageListEmpty
          bucket={bucket}
          isFiltered={!!query || filter !== 'all'}
          missing={gaps.missing}
          isCut={isCut}
          onRetry={onRetry}
        />
      )}
    </div>
  )
}
