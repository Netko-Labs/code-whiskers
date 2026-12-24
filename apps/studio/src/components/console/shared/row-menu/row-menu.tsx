import { Button } from '@code-whiskers/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconDots } from '@tabler/icons-react'
import { ROW_CONTROL } from '@/components/shared/data-list'
import type { RowMenuProps } from './lib'

/** Everything that can be done to one row, at its end, with `RowMenuDelete` last. */
export function RowMenu({
  name,
  describedBy,
  hasFocus = false,
  finalFocus,
  children,
}: RowMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            autoFocus={hasFocus}
            aria-label={`Actions for ${name}`}
            aria-describedby={describedBy}
            className={cn(ROW_CONTROL, 'text-muted-foreground')}
          />
        }
      >
        <IconDots stroke={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-auto min-w-40"
        finalFocus={finalFocus}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
