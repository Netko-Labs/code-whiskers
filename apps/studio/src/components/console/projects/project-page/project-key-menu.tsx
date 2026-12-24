import { Button } from '@code-whiskers/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { IconDots } from '@tabler/icons-react'
import { useRef } from 'react'
import type { ProjectKeyMenuProps } from './lib'

export function ProjectKeyMenu({
  projectKey,
  isLastEnabled,
  hasFocus,
  onRename,
  onToggle,
  onDelete,
}: ProjectKeyMenuProps) {
  // Renaming removes this menu, and one that closes without its button gives the focus to whatever
  // had it before, not to the field that just took it.
  const isRenaming = useRef(false)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            autoFocus={hasFocus}
            aria-label={`Change the key ${projectKey.label}`}
            className="text-muted-foreground"
          />
        }
      >
        <IconDots className="size-4" stroke={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-auto min-w-44"
        finalFocus={() => !isRenaming.current}
      >
        <DropdownMenuItem
          onClick={() => {
            isRenaming.current = true
            onRename()
          }}
        >
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onToggle}>
          {projectKey.isEnabled ? 'Disable' : 'Enable'}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" disabled={isLastEnabled} onClick={onDelete}>
          {isLastEnabled ? 'Delete (add another key first)' : 'Delete…'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
