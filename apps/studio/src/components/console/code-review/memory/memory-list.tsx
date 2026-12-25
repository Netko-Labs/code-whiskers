import { Fragment } from 'react'
import { DataGroupHeader, DataList, DataListFooter } from '@/components/shared/data-list'
import { formatInteger } from '@/components/shared/stats'
import { groupByKind, KIND_META, LIST_FOOTER, type MemoryListProps, useNoteActions } from './lib'
import { MemoryListHeader } from './memory-list-header'
import { MemoryNoteRow } from './memory-note-row'

/** Grouped by what a note does to a review, so the kind is said once, in words. */
export function MemoryList({ notes, tab, onEdit }: MemoryListProps) {
  const actions = useNoteActions()

  return (
    <>
      <MemoryListHeader tab={tab} />
      <DataList label={tab === 'active' ? 'Notes in use' : 'Retired notes'}>
        {groupByKind(notes).map((group) => (
          <Fragment key={group.kind}>
            <DataGroupHeader
              label={
                <>
                  {KIND_META[group.kind].plural}{' '}
                  <span className="ml-1 font-mono font-normal text-muted-foreground tabular-nums">
                    {formatInteger(group.notes.length)}
                  </span>{' '}
                  {tab === 'active' && (
                    <span className="ml-2 @max-2xl/list:hidden font-normal text-muted-foreground">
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
