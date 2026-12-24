import { DataList, DataListSkeleton } from '@/components/shared/data-list'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import {
  ACTIVITY_LIMIT,
  canUndo,
  forScope,
  isEntryShown,
  type MemoryActivityListProps,
  repositoryNamer,
  useMemoryActivity,
} from '../lib'
import { MemoryNoMatch } from '../memory-empty'
import { MemoryActivityRow } from './memory-activity-row'

/** Every change to a note, by a person or by Whiskers, and the way to take it back. */
export function MemoryActivityList({ view, state }: MemoryActivityListProps) {
  const activity = useMemoryActivity()
  const nameOf = repositoryNamer(state.repositories)
  const shown = activity.entries.filter((entry) => isEntryShown(entry, view.filter, nameOf))
  const noteIds = new Set(state.notes.map(({ id }) => id))

  if (activity.isLoading) return <DataListSkeleton rows={6} density="auto" />
  if (activity.isError) {
    return (
      <ErrorState
        title="Activity did not load"
        description="The server did not answer. Nothing is lost; try again in a moment."
        onRetry={activity.retry}
      />
    )
  }
  if (shown.length === 0 && view.isFiltered) return <MemoryNoMatch view={view} what="change" />
  if (shown.length === 0) {
    return (
      <EmptyState
        size="inline"
        expression="sleeping"
        title={`No changes${forScope(view.filter.scope)} yet`}
        description="A note added, edited, retired or deleted shows here, with the way to take it back."
      />
    )
  }

  return (
    <>
      <DataList label="Changes to notes" isDivided>
        {shown.map((entry) => (
          <MemoryActivityRow
            key={entry.id}
            entry={entry}
            repositoryName={nameOf}
            isUndoable={canUndo(entry, noteIds.has(entry.noteId))}
            isUndoing={activity.undoingId === entry.id}
            onUndo={() => activity.undo(entry)}
          />
        ))}
      </DataList>
      <p className="m-0 px-gutter py-3 text-2xs text-faint">
        Undo puts the note back the way it was before that one change.
        {activity.entries.length >= ACTIVITY_LIMIT &&
          ` These are the newest ${ACTIVITY_LIMIT} changes; older ones are not listed.`}
      </p>
    </>
  )
}
