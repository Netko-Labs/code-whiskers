import { DataListSkeleton } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { missingNote } from '../../shared/console-data'
import { useIsRevealed } from '../../shared/reveal'
import { type TriageListProps, useSelectedRow, useTriageKeys } from '../lib'
import { TriageEmpty } from './triage-empty'
import { TriageGroups } from './triage-groups'
import { TriageListFooter } from './triage-list-footer'

/** The scroller of the page's left half: rows, or why there are none. */
export function TriageList({ model, open, selected, toolbar, onClear }: TriageListProps) {
  const { scope, words, gaps, beyond, isSettled, retry } = model
  // The lists answer one after the other: a row shown before the last would move from under a tap.
  const isRevealed = useIsRevealed(!scope.isGone && gaps.waiting.length > 0)
  const entries = isRevealed ? model.entries : []
  const ref = useSelectedRow(isRevealed ? open.id : undefined)
  useTriageKeys({ entries, open, selected })
  // With everything read dealt with, the page asks for the next issues: that is not an empty list.
  const isReading = !scope.isGone && (!isSettled || (!words && beyond.hasMore && !beyond.isError))

  return (
    <div ref={ref} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
      {toolbar}
      {entries.length > 0 && gaps.missing.length > 0 && (
        <LoadNote isStrip onRetry={retry}>
          {missingNote(gaps.missing)}
        </LoadNote>
      )}
      {entries.length === 0 && isReading ? (
        <DataListSkeleton rows={8} density="auto" />
      ) : (
        <>
          <TriageGroups model={model} selectedId={open.id} />
          {entries.length > 0 ? (
            <TriageListFooter model={model} />
          ) : (
            <TriageEmpty model={model} onClear={onClear} />
          )}
        </>
      )}
    </div>
  )
}
