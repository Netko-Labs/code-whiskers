import { Button } from '@code-whiskers/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { IconBookmarkFilled, IconChevronDown } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import type { OpenedViewMenuProps } from './lib'

/** Only its owner can change a view; anyone who opened it can keep a changed copy. */
export function OpenedViewMenu({
  ref,
  opened,
  isUpdating,
  onUpdate,
  onSaveAsNew,
}: OpenedViewMenuProps) {
  const { saved, isChanged } = opened

  return (
    <span className="flex items-center gap-2">
      {isChanged && saved.isMine && (
        <Button size="sm" disabled={isUpdating} onClick={onUpdate}>
          Update<span className="max-md:sr-only"> query</span>
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={ref}
          render={<Button size="sm" variant="outline" className="max-w-[min(13rem,24vw)]" />}
        >
          <IconBookmarkFilled className="size-3.5" />
          <span className="min-w-0 truncate">{saved.name}</span>
          <IconChevronDown className="size-3 text-muted-foreground" stroke={2} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-auto min-w-52">
          {!saved.isMine && (
            <p className="m-0 px-2 py-1.5 text-2xs text-muted-foreground">
              {saved.ownerName ? `${saved.ownerName}’s query` : 'Someone else’s query'}. Only they
              can change it.
            </p>
          )}
          <DropdownMenuItem onClick={onSaveAsNew}>Save as a new query</DropdownMenuItem>
          <DropdownMenuItem render={<Link to="/console/saved-queries" />}>
            All saved queries
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  )
}
