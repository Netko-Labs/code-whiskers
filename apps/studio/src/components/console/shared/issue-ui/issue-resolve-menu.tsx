import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { Shortcut } from '@/components/shared/kbd'
import { RESOLVE_OPTIONS } from '../issue-lifecycle'
import type { IssueResolveMenuProps } from './lib'

export function IssueResolveMenu({
  trigger,
  onSelect,
  align = 'end',
  children,
}: IssueResolveMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent align={align} sideOffset={6} className="w-auto min-w-56">
        {RESOLVE_OPTIONS.map((option) => (
          <DropdownMenuItem key={option.mode} onClick={() => onSelect(option.mode)}>
            {option.label}
            <Shortcut keys={option.keys} className="ml-auto" />
          </DropdownMenuItem>
        ))}
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
