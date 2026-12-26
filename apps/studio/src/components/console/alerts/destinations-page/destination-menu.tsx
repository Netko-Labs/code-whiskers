import { DropdownMenuItem } from '@code-whiskers/ui/components/dropdown-menu'
import { RowMenu, RowMenuDelete } from '../../shared/row-menu'
import type { DestinationMenuProps } from './lib'

export function DestinationMenu({
  name,
  isTesting,
  onTest,
  onEdit,
  onDelete,
}: DestinationMenuProps) {
  return (
    <RowMenu name={name}>
      {/* A row with room has a button for it. */}
      <DropdownMenuItem disabled={isTesting} onClick={onTest} className="md:hidden">
        Send test
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem>
      <RowMenuDelete onClick={onDelete} />
    </RowMenu>
  )
}
