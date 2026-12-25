import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { SNOOZE_OPTIONS } from '../issue-lifecycle'
import type { IssueSnoozeMenuProps } from './lib'

export function IssueSnoozeMenu({
  trigger,
  onSelect,
  triggerRef,
  sticky,
  align = 'end',
}: IssueSnoozeMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger ref={triggerRef} render={trigger} />
      <DropdownMenuContent align={align} sideOffset={6} sticky={sticky} className="w-auto min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Snooze for</DropdownMenuLabel>
          {SNOOZE_OPTIONS.map((option) => (
            <DropdownMenuItem key={option.id} onClick={() => onSelect(option.choice)}>
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
