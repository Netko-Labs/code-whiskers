import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { DataRow, ROW_CONTROL, ROW_LINK } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { onFirstClick } from '@/shared/dom-events'
import { type MemoryNoteRowProps, NOTE_GRID, noteTextId } from './lib'
import { MemoryNoteMenu } from './memory-note-menu'
import { NoteEvidence } from './note-evidence'
import { NotePlace } from './note-place'

export function MemoryNoteRow({ note, actions, onEdit }: MemoryNoteRowProps) {
  const isRetired = note.status === 'retired'

  return (
    <DataRow
      density="auto"
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0 @min-2xl/list:gap-x-6',
        NOTE_GRID[note.status],
      )}
    >
      <div className="flex min-w-0 flex-col">
        <button
          type="button"
          id={noteTextId(note)}
          onClick={onEdit}
          className={cn(
            ROW_LINK,
            'cursor-pointer whitespace-pre-line text-pretty text-left text-ui leading-5',
            isRetired ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          <CodeText>{note.body}</CodeText>
        </button>
        <NotePlace note={note} />
      </div>
      <NoteEvidence note={note} />
      <div
        className={cn(
          ROW_CONTROL,
          'col-start-2 row-span-2 row-start-1 flex items-center justify-end gap-1 self-center @min-2xl/list:col-start-4 @min-2xl/list:row-span-1',
        )}
      >
        {isRetired && (
          <Button
            size="xs"
            variant="outline"
            aria-describedby={noteTextId(note)}
            disabled={actions.isPending}
            onClick={onFirstClick(() => actions.run({ kind: 'restore', note }))}
          >
            Use again
          </Button>
        )}
        <MemoryNoteMenu note={note} actions={actions} onEdit={onEdit} />
      </div>
    </DataRow>
  )
}
