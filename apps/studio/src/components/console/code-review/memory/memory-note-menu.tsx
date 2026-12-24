import { Button } from '@code-whiskers/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { IconDots } from '@tabler/icons-react'
import { KIND_META, type MemoryNoteMenuProps, noteTextId } from './lib'

export function MemoryNoteMenu({ note, actions, onEdit }: MemoryNoteMenuProps) {
  const isRetired = note.status === 'retired'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Change this ${KIND_META[note.kind].noun}`}
            aria-describedby={noteTextId(note)}
            className="text-muted-foreground"
          />
        }
      >
        <IconDots className="size-4" stroke={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-36">
        <DropdownMenuItem onClick={onEdit}>Edit…</DropdownMenuItem>
        <DropdownMenuItem
          disabled={actions.isPending}
          onClick={() => actions.run({ kind: isRetired ? 'restore' : 'retire', note })}
        >
          {isRetired ? 'Use again' : 'Retire'}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={actions.isPending}
          onClick={() => actions.run({ kind: 'delete', note })}
        >
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
