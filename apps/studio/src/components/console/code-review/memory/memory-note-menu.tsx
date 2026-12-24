import { DropdownMenuItem } from '@code-whiskers/ui/components/dropdown-menu'
import { RowMenu, RowMenuDelete } from '../../shared/row-menu'
import { KIND_META, type MemoryNoteMenuProps, noteTextId } from './lib'

export function MemoryNoteMenu({ note, actions, onEdit }: MemoryNoteMenuProps) {
  const isRetired = note.status === 'retired'

  return (
    <RowMenu name={`this ${KIND_META[note.kind].noun}`} describedBy={noteTextId(note)}>
      <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem>
      <DropdownMenuItem
        disabled={actions.isPending}
        onClick={() => actions.run({ kind: isRetired ? 'restore' : 'retire', note })}
      >
        {isRetired ? 'Use again' : 'Retire'}
      </DropdownMenuItem>
      <RowMenuDelete
        disabled={actions.isPending}
        onClick={() => actions.run({ kind: 'delete', note })}
      />
    </RowMenu>
  )
}
