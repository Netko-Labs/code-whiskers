import { DropdownMenuItem } from '@code-whiskers/ui/components/dropdown-menu'
import { useRef } from 'react'
import { RowMenu, RowMenuDelete } from '../../shared/row-menu'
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
    <RowMenu
      name={`the key ${projectKey.label}`}
      hasFocus={hasFocus}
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
      <RowMenuDelete disabled={isLastEnabled} onClick={onDelete}>
        {isLastEnabled ? 'Delete (add another key first)' : undefined}
      </RowMenuDelete>
    </RowMenu>
  )
}
