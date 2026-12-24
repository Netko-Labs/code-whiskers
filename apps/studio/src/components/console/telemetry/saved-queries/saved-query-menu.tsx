import { Button } from '@code-whiskers/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconDots } from '@tabler/icons-react'
import { ROW_CONTROL } from '@/components/shared/data-list'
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
            className={cn(ROW_CONTROL, 'text-muted-foreground')}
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
