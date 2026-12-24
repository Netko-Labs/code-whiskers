import { cn } from '@code-whiskers/ui/lib/utils'
import { Fragment } from 'react'
import {
  DataGroupHeader,
  DataList,
  DataListFooter,
  DataListHeader,
} from '@/components/shared/data-list'
import { formatInteger } from '@/components/shared/stats'
import {
  groupByKind,
  KIND_META,
  LIST_FOOTER,
  type MemoryListProps,
  NOTE_GRID,
  useNoteActions,
} from './lib'
import { MemoryNoteRow } from './memory-note-row'

/** Grouped by what a note does to a review, so the kind is said once, in words. */
export function MemoryList({ notes, tab, onEdit }: MemoryListProps) {
  const actions = useNoteActions()

  return (
    <>
      <div aria-hidden className="@container/list">
        <DataListHeader
          className={cn('@max-2xl/list:hidden @min-2xl/list:grid gap-x-6', NOTE_GRID[tab])}
        >
          <span>Note</span>
          <span>From</span>
          <span>Read in</span>
        </DataListHeader>
      </div>
      <DataList label={tab === 'active' ? 'Notes in use' : 'Retired notes'} isDivided>
        {groupByKind(notes).map((group) => (
          <Fragment key={group.kind}>
            <DataGroupHeader
              label={
                <>
                  {KIND_META[group.kind].plural}
                  <span className="ml-2 font-mono font-normal text-muted-foreground tabular-nums">
                    {formatInteger(group.notes.length)}
                  </span>
                  {tab === 'active' && (
                    <span className="ml-3 @max-2xl/list:hidden font-normal text-muted-foreground">
                      {KIND_META[group.kind].hint}
                    </span>
                  )}
                </>
              }
            />
            {group.notes.map((note) => (
              <MemoryNoteRow
                key={note.id}
                note={note}
                actions={actions}
                onEdit={() => onEdit(note)}
              />
            ))}
          </Fragment>
        ))}
      </DataList>
      <DataListFooter>{LIST_FOOTER[tab]}</DataListFooter>
    </>
  )
}
