import { DropdownMenuItem, DropdownMenuSeparator } from '@code-whiskers/ui/components/dropdown-menu'
import type { RowMenuDeleteProps } from './lib'

export function RowMenuDelete({ children = 'Delete', ...props }: RowMenuDeleteProps) {
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" {...props}>
        {children}
      </DropdownMenuItem>
    </>
  )
}
