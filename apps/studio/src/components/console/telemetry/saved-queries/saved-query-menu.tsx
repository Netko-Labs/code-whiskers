import { Button } from '@code-whiskers/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { IconDots } from '@tabler/icons-react'
import type { SavedQueryMenuProps } from './lib'

export function SavedQueryMenu({ saved, onEdit, onDelete }: SavedQueryMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Change ${saved.name}`}
            className="relative z-[1] text-muted-foreground"
          />
        }
      >
        <IconDots className="size-4" stroke={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-44">
        <DropdownMenuItem onClick={() => onEdit(saved)}>Rename or share…</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={() => onDelete(saved)}>
          Delete…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
