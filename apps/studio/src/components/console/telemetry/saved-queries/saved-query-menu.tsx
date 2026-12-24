import { DropdownMenuItem } from '@code-whiskers/ui/components/dropdown-menu'
import { RowMenu, RowMenuDelete } from '../../shared/row-menu'
import type { SavedQueryMenuProps } from './lib'

export function SavedQueryMenu({ saved, onEdit, onDelete }: SavedQueryMenuProps) {
  return (
    <RowMenu name={saved.name}>
      <DropdownMenuItem onClick={() => onEdit(saved)}>Rename or share</DropdownMenuItem>
      <RowMenuDelete onClick={onDelete} />
    </RowMenu>
  )
}
